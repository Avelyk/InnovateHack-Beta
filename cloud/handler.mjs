import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import { facilities, seed, START, MIN, applyUpdate, closeTime } from '../src/model.mjs'
import { emptyOperations, summarize, requestCheck, feedback, recordChange } from '../src/operations.mjs'
import { handoffSnapshot } from '../src/handoff.mjs'
import { createHandoffAssistant } from '../gemini.mjs'
import { createStore } from './store.mjs'

const digest = value => createHash('sha256').update(value).digest('hex')
const same = (a, b) => typeof a === 'string' && typeof b === 'string' &&
  timingSafeEqual(Buffer.from(digest(a), 'hex'), Buffer.from(digest(b), 'hex'))
const day = t => new Date(t + 8 * 3600000).toISOString().slice(0, 10)
const fresh = t => ({ date: day(t), start: t, data: seed(), ops: emptyOperations() })
const initial = t => ({ db: fresh(t), sessions: {}, attempts: [], votes: {}, aiNext: 0, aiCache: {} })
const clock = (db, t) => START + Math.max(0, t - db.start)
const cookieToken = (req, name) => req.headers.cookie?.match(new RegExp('(?:^|; )' + name + '=([a-f0-9]{64})(?:;|$)'))?.[1]
const keyOf = token => token ? digest(token) : ''
const session = (state, key, t) => state.sessions[key]?.expires > t ? state.sessions[key] : null
const reply = (status, body, cookie) => ({ status, body, cookie })
const err = (status, error) => reply(status, { error })
const cookie = (name, token, age) => name + '=' + token + '; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=' + age
const allowed = new Set(['status','display','login','logout','city/login','city/logout','city/request','city/reset','update','feedback','handoff'])
const validSecret = s => typeof s === 'string' && s.length >= 16 && s.length <= 128

export function makeHandler({ store, env = process.env, time = Date.now, assistant = createHandoffAssistant(env.GEMINI_API_KEY?.trim()) }) {
  const staffSecret = env.MQ_STAFF_SECRET
  const citySecret = env.MQ_CITY_SECRET
  function roles(state, req, t) {
    const a = keyOf(cookieToken(req, 'mq')), b = keyOf(cookieToken(req, 'mq_city'))
    const staff = session(state, a, t), city = session(state, b, t)
    return { a, b, desk: staff && staff.id !== 'city' ? staff.id : null, city: city?.id === 'city' }
  }
  function snapshot(state, req, t, display = false) {
    const { db } = state
    const base = { data: db.data, start: db.start, date: db.date, now: clock(db,t) }
    if (display) return base
    const { desk, city } = roles(state, req, t)
    return { ...base, staff: desk, tasks: desk ? db.ops.requests.filter(r=>r.id===desk && !r.resolved) : [],
      ops: city ? db.ops : null,
      ...(desk ? { handoff: {...handoffSnapshot(db,desk,base.now), configured: assistant.configured} } : {}) }
  }
  // Each retry reads shared state afresh; compare-and-set prevents lost updates across instances.
  async function transaction(work) {
    for (let i=0;i<6;i++) {
      const t = time()
      const row = await store.read(initial(t))
      const state = structuredClone(row.state)
      let dirty = false
      if (state.db.date !== day(t)) {
        state.db = fresh(t); state.votes = {}; state.aiCache = {}; dirty = true
      }
      const out = await work(state, t)
      if (!dirty && !out.write) return out.result
      if (await store.compareAndSet(row.version,state)) return out.result
    }
    return err(503,'Board is busy. Please retry.')
  }
  const result = (r, write=false) => ({result:r,write})
  async function action(path, req, input) {
    const outcome = await transaction((state,t) => {
      const {db}=state
      const stamp=clock(db,t)
      const r=roles(state,req,t)
      const isCity=path.startsWith('city/')
      const name=isCity?'mq_city':'mq'
      const existing=isCity?r.b:r.a
      const respond=()=>reply(200,snapshot(state,req,t))
      if(path==='status'||path==='display') return result(reply(200,snapshot(state,req,t,path==='display')))
      if(path==='login'||path==='city/login') {
        if(!validSecret(staffSecret)||!validSecret(citySecret)||staffSecret===citySecret)
          return result(err(503,'Demo staff access is not configured.'))
        state.attempts=state.attempts.filter(x=>t-x<MIN)
        if(state.attempts.length>=20) return result(err(429,'Please retry in one minute.'))
        if(!same(input.pin,isCity?citySecret:staffSecret)||(!isCity&&!facilities.some(f=>f.id===input.id))) {
          state.attempts.push(t)
          return result(err(401,'Incorrect demo access code.'),true)
        }
        for(const k of Object.keys(state.sessions)) if(state.sessions[k].expires<=t) delete state.sessions[k]
        delete state.sessions[existing]
        if(Object.keys(state.sessions).length>=500) return result(err(429,'Too many active demo sessions.'))
        const token=randomBytes(32).toString('hex')
        state.sessions[keyOf(token)]={id:isCity?'city':input.id,expires:t+480*MIN}
        return result(reply(200,{ok:true},cookie(name,token,28800)),true)
      }
      if(path==='logout'||path==='city/logout') {
        delete state.sessions[existing]
        return result(reply(200,{ok:true},cookie(name,'',0)),true)
      }
      if(isCity&&!r.city) return result(err(403,'Sign in to the city dashboard.'))
      if(path!=='feedback'&&!isCity&&(!r.desk||input.id!==r.desk))
        return result(err(403,'Sign in to this facility again.'))
      if(input.start!==db.start) return result(err(409,'The demo day changed. Refresh and try again.'))
      if(path==='city/reset') {
        state.db=fresh(t); state.votes={}; state.aiCache={}
        return result(respond(),true)
      }
      if(path==='handoff') {
        if(Object.keys(input).some(k=>!['id','start','version'].includes(k))) return result(err(400,'Invalid handoff fields.'))
        const current=handoffSnapshot(db,r.desk,stamp)
        if(input.version!==current.version) return result(err(409,'The board changed. Review the latest reports and try again.'))
        if(!assistant.configured) return result(err(503,'Configure the server Gemini API key to generate a brief.'))
        const cached=state.aiCache[r.desk]
        if(cached?.version===current.version&&stamp-cached.at<5*MIN) return result(reply(200,cached))
        if(t<state.aiNext) return result(err(429,'Please wait a moment before generating another handoff.'))
        // Reserve shared generation slot before making the external call, not during CAS retry.
        state.aiNext=t+35000
        return result({generate:{desk:r.desk,key:r.a,current,stamp}},true)
      }
      const row=summarize(db.data,db.ops,stamp).find(x=>x.id===input.id&&x.service===input.service)
      if(!row) return result(err(400,'Unknown facility service'))
      if(row.report.revision!==input.revision) return result(err(409,'Status changed. Review the latest update and try again.'))
      try {
        if(path==='feedback') {
          if(Object.keys(input).some(k=>!['id','service','revision','start','answer'].includes(k))) return result(err(400,'Invalid feedback fields.'))
          const recent=(state.votes[row.key]||[]).filter(x=>stamp-x<MIN)
          if(recent.length>=12) return result(err(429,'Please wait a minute before responding again.'))
          feedback(db.ops,row,input.answer,stamp); state.votes[row.key]=[...recent,stamp]
          return result(reply(200,{ok:true}),true)
        }
        if(path==='city/request') {
          if(db.ops.requests.length>=2000) return result(err(429,'Demo request limit reached.'))
          requestCheck(db.ops,row,stamp); return result(respond(),true)
        }
        if(path!=='update') return result(err(404,'Unknown action'))
        const at=input.at??stamp
        if(!Number.isFinite(at)||at>stamp||at<START||at<(row.report.updatedAt||0)||stamp>=closeTime(row.facility,input.service))
          return result(err(409,'The update is out of date or the service has closed.'))
        const next=applyUpdate(row.report,input.patch,at)
        if(input.patch.cutoff!=null&&(input.patch.cutoff>closeTime(row.facility,input.service)||input.patch.cutoff<=stamp))
          return result(err(409,'Choose a future cutoff within service hours.'))
        if(input.verify&&(!row.request||at<row.request.at)) return result(err(409,'Review the latest verification request.'))
        db.data[r.desk][input.service]=next
        recordChange(db.ops,row,next,input.patch,at)
        return result(respond(),true)
      } catch(e) { return result(err(400,e.message)) }
    })
    if(!outcome.generate) return outcome
    const {desk,key,current,stamp}=outcome.generate
    const brief=await assistant.generate(desk,current,stamp)
    return transaction((state,t)=>{
      if(session(state,key,t)?.id!==desk) return result(err(403,'Sign in to this facility again.'))
      if(handoffSnapshot(state.db,desk,clock(state.db,t)).version!==current.version)
        return result(err(409,'The board changed. Review the latest reports and try again.'))
      if(brief.code) {
        if(brief.code===429) { state.aiNext=Math.max(state.aiNext,t+MIN); return result(reply(brief.code,brief),true) }
        return result(reply(brief.code,brief))
      }
      state.aiCache[desk]=brief
      return result(reply(200,brief),true)
    })
  }
  return async function handle(path, req, res) {
    let output
    try {
      if(!allowed.has(path)) output=err(404,'Unknown API endpoint')
      else if(['status','display'].includes(path)) {
        output=req.method==='GET'?await action(path,req,{}):err(405,'Method not allowed')
      } else if(req.method!=='POST') output=err(405,'Method not allowed')
      else if(req.headers.origin!=='https://'+req.headers.host) output=err(403,'Invalid request origin')
      else if(req.headers['content-type']?.split(';')[0].trim()!=='application/json') output=err(415,'JSON required')
      else {
        let raw=req.body
        if(raw===undefined) {
          raw=''
          for await(const chunk of req) { raw+=chunk; if(Buffer.byteLength(raw)>5000) break }
        }
        if(Buffer.isBuffer(raw)) raw=raw.toString('utf8')
        if(typeof raw!=='string') raw=JSON.stringify(raw)
        if(Buffer.byteLength(raw)>5000) output=err(413,'Update too large')
        else {
          let input
          try { input=JSON.parse(raw) } catch { output=err(400,'Invalid JSON') }
          if(!output) output=(!input||typeof input!=='object'||Array.isArray(input))?err(400,'Invalid request body'):await action(path,req,input)
        }
      }
    } catch(e) {
      console.error('MediQueue cloud API failed')
      output=err(503,'Service temporarily unavailable. Please retry.')
    }
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Type','application/json; charset=utf-8')
    if(output.cookie) res.setHeader('Set-Cookie',output.cookie)
    res.statusCode=output.status
    res.end(JSON.stringify(output.body))
  }
}

export function route(path) {
  return async (req,res) => {
    try { await makeHandler({store:createStore()})(path,req,res) }
    catch {
      res.statusCode=503
      res.setHeader('Cache-Control','no-store')
      res.setHeader('Content-Type','application/json; charset=utf-8')
      res.end(JSON.stringify({error:'Database configuration missing or unavailable.'}))
    }
  }
}
