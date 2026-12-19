import {createServer} from 'node:http'
import {randomUUID} from 'node:crypto'
import {pathToFileURL} from 'node:url'

// Local fixtures only. No database or production credentials required.
const menu = [
  ['Iced Latte', 'กาแฟนมเย็น', 85, true],
  ['Americano', 'กาแฟดำ', 65, true],
  ['Matcha', 'มัทฉะนมสด', 95, false]
].map(([name, description, price, available], i) => ({
  id: '00000000-0000-4000-8000-00000000000' + (i+1),
  name, description, price, available
}))

export function preview() {
  return createServer((req,res) => {
    const send = (status, body) => {
      res.writeHead(status, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'})
      res.end(JSON.stringify(body))
    }
    const error = (status,code,message) => send(status,{code,message,fieldErrors:[],traceId:randomUUID()})
    if (req.method !== 'GET') return error(405,'METHOD_NOT_ALLOWED','GET only')
    let url
    try { url = new URL(req.url,'http://localhost') }
    catch { return error(400,'BAD_REQUEST','Invalid URL') }
    const base = '/api/v1/products'
    if (url.pathname === base) {
      const param = (key, fallback) => {
        const value = url.searchParams.get(key) ?? fallback
        return /^\d+$/.test(value) ? Number(value) : NaN
      }
      const page = param('page','0'), size = param('size','20')
      if (!Number.isSafeInteger(page) || !Number.isSafeInteger(size) || size<1 || size>100)
        return error(400,'INVALID_PAGE','Use page >= 0 and size 1 to 100')
      return send(200,{content:menu.slice(page*size,(page+1)*size),page,size,totalElements:menu.length})
    }
    const item = menu.find(p => url.pathname === base+'/'+p.id)
    return item ? send(200,item) : error(404,'NOT_FOUND','Product or route not found')
  })
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 8080)
  preview().listen(port,'127.0.0.1',()=>console.log('Sample data only: http://127.0.0.1:'+port+'/api/v1/products'))
}
