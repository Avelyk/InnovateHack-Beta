import assert from 'node:assert/strict'
import test from 'node:test'
import { makeHandler } from '../cloud/handler.mjs'
import { createStore } from '../cloud/store.mjs'
import { MIN } from '../src/model.mjs'
const env = {MQ_STAFF_SECRET:'testing-staff-secret-123',MQ_CITY_SECRET:'testing-city-secret-456'}
function memory() {
  let row
  return {
    read: async initial => structuredClone(row??=( {version:0,state:initial} )),
    compareAndSet: async (version,state) => {
      if(version!==row.version) return false
      row={version:version+1,state:structuredClone(state)}
      return true
    },
  }
}
const call = async (handler,path,{body, cookies='',origin='https://demo.example',method}={})=>{
  const headers={}
  const res={setHeader:(k,v)=>headers[k]=v,end:s=>res.data=JSON.parse(s)}
  await handler(path,{method:method??(body?'POST':'GET'),headers:{host:'demo.example',origin,cookie:cookies,'content-type':'application/json'},body},res)
  return {status:res.statusCode,data:res.data,headers,cookie:headers['Set-Cookie']?.split(';')[0]}
}
test('cloud routes: shared status, login, update, feedback, city verification, logout and reset',async()=>{
  const store=memory()
  let t=Date.parse('2026-12-19T02:00:00Z')
  const a=makeHandler({store,env,time:()=>t})
  const b=makeHandler({store,env,time:()=>t})
  const snap=(await call(a,'status')).data
  assert.equal(Object.keys(snap.data).length,6)
  assert.equal((await call(b,'display')).data.start,snap.start)
  assert.equal((await call(a,'login',{body:{id:'carmen',pin:'2468'}})).status,401)
  assert.equal((await call(a,'login',{body:{id:'carmen',pin:env.MQ_STAFF_SECRET},origin:'https://evil.example'})).status,403)
  const login=await call(a,'login',{body:{id:'carmen',pin:env.MQ_STAFF_SECRET}})
  assert.equal(login.status,200)
  assert.match(login.headers['Set-Cookie'],/HttpOnly; Secure; SameSite=Strict/)
  const cookies=login.cookie
  const city=(await call(b,'city/login',{body:{pin:env.MQ_CITY_SECRET}})).cookie
  const staffSnap=(await call(b,'status',{cookies})).data
  assert.equal(staffSnap.staff,'carmen')
  assert.equal(staffSnap.ops,null)
  assert.ok(staffSnap.handoff)
  const key={id:'carmen',service:'general',start:snap.start,revision:0}
  assert.equal((await call(b,'update',{body:{...key,patch:{crowd:1}}})).status,403)
  assert.equal((await call(b,'update',{cookies,body:{...key,id:'borja',patch:{crowd:1}}})).status,403)
  assert.equal((await call(b,'feedback',{body:{...key,answer:'no'}})).status,200)
  assert.equal((await call(a,'city/request',{cookies:city,body:key})).status,200)
  t+=1000
  const responses=await Promise.all([
    call(a,'update',{cookies,body:{...key,patch:{crowd:1}}}),
    call(b,'update',{cookies,body:{...key,patch:{crowd:2}}}),
  ])
  assert.deepEqual(responses.map(x=>x.status).sort(),[200,409])
  const publicSnap=(await call(b,'status')).data
  assert.equal(publicSnap.data.carmen.general.revision,1)
  assert.equal(publicSnap.staff,null)
  assert.equal(publicSnap.ops,null)
  assert.equal(publicSnap.handoff,undefined)
  const citySnap=(await call(a,'status',{cookies:city})).data
  assert.equal(citySnap.ops.feedback['carmen/general'].no,1)
  assert.ok(citySnap.ops.requests[0].resolved)
  assert.equal((await call(a,'logout',{cookies,body:{}})).status,200)
  assert.equal((await call(b,'status',{cookies})).data.staff,null)
  t+=1000
  assert.equal((await call(b,'city/reset',{cookies:city,body:{start:snap.start}})).status,200)
  assert.equal((await call(a,'status')).data.data.carmen.general.revision,0)
  assert.equal((await call(a,'city/logout',{cookies:city,body:{}})).status,200)
  assert.equal((await call(b,'status',{cookies:city})).data.ops,null)
  t+=24*60*MIN
  assert.notEqual((await call(b,'status')).data.date,snap.date)
})
test('handoff requires auth, validates version and caches result in shared state',async()=>{
  const store=memory()
  let calls=0
  const assistant={configured:true,generate:async(id,current,now)=>{calls++;return {version:current.version,at:now,order:[]}}}
  const opts={store,env,time:()=>1700000000000,assistant}
  const a=makeHandler(opts),b=makeHandler(opts)
  const cookies=(await call(a,'login',{body:{id:'carmen',pin:env.MQ_STAFF_SECRET}})).cookie
  const snap=(await call(b,'status',{cookies})).data
  const body={id:'carmen',start:snap.start,version:snap.handoff.version}
  assert.equal((await call(a,'handoff',{body})).status,403)
  assert.equal((await call(a,'handoff',{cookies,body:{...body,version:'old'}})).status,409)
  assert.equal((await call(a,'handoff',{cookies,body})).status,200)
  assert.equal((await call(b,'handoff',{cookies,body})).status,200)
  assert.equal(calls,1)
})
test('Supabase store inserts once and uses version-filtered compare-and-set',async()=>{
  let row
  const db=createStore({SUPABASE_URL:'https://example.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_fake',MQ_BOARD_ID:'test'},async(url,opts)=>{
    assert.equal(opts.headers.apikey,'sb_secret_fake')
    const q=new URL(url).searchParams
    if(opts.method==='POST') row??=JSON.parse(opts.body)
    if(opts.method==='PATCH') {
      if(q.get('version')!=='eq.'+row.version) return Response.json([])
      Object.assign(row,JSON.parse(opts.body))
    }
    return Response.json(row?[row]:[])
  })
  assert.deepEqual((await db.read({x:1})).state,{x:1})
  assert.deepEqual((await db.read({x:9})).state,{x:1})
  assert.equal(await db.compareAndSet(0,{x:2}),true)
  assert.equal(await db.compareAndSet(0,{x:3}),false)
  assert.deepEqual((await db.read({})).state,{x:2})
})
test('all eleven Vercel route modules import and export request functions',async()=>{
  for(const path of ['status','display','login','logout','update','feedback','handoff','city/login','city/logout','city/request','city/reset']) {
    const mod=await import('../api/'+path+'.js')
    assert.equal(typeof mod.default,'function')
  }
})
test('cloud routes reject wrong methods, malformed JSON and missing secrets', async()=>{
  const a=makeHandler({store:memory(),env:{}})
  assert.equal((await call(a,'status',{method:'POST',body:{}})).status,405)
  assert.equal((await call(a,'login',{body:'not json'})).status,400)
  assert.equal((await call(a,'login',{body:{pin:'testing-staff-secret-123',id:'carmen'}})).status,503)
  assert.equal((await call(a,'display')).status,200)
})
