import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {preview} from './server.mjs'

test('BrewSpace local catalog',async t=>{
  const server = preview().listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  const get = (path='', method='GET')=>fetch('http://127.0.0.1:'+server.address().port+'/api/v1/products'+path,{method})
  const list = await (await get()).json()
  assert.equal(list.totalElements,3)
  assert.equal(list.content[0].description,'กาแฟนมเย็น')
  assert.deepEqual(await (await get('/'+list.content[0].id)).json(), list.content[0])
  assert.deepEqual((await (await get('?page=1&size=2')).json()).content,[list.content[2]])
  assert.deepEqual((await (await get('?page=2&size=2')).json()).content,[])
  for (const [path,method,status] of [['?size=0','GET',400],['?page=-1','GET',400],['/missing','GET',404],['','POST',405]]) {
    const response=await get(path,method)
    assert.equal(response.status,status)
    assert.ok((await response.json()).traceId)
  }
})
