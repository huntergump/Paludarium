import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'
import type { PGlite } from '@electric-sql/pglite'
import { habitat } from './src/world/habitat.ts'
import { survey } from './src/world/scramble.ts'

// Vite can configure a replacement server before closing the old one.
// Share a single writer across hot restarts and await the final checkpoint.
type DevelopmentStore={db:PGlite,users:number}
const runtime=globalThis as typeof globalThis & {paludariumStore?:DevelopmentStore}
let store:DevelopmentStore|undefined

const greetings=[
  ['gus','Grandpa Gus','Hold your horses...'],
  ['octa','Octa','You saw nothing...'],
  ['gandalf','Gandalf',"I'm not here..."],
  ['ditto','Ditto','Just one wire...'],
]

// Hand-lettered balloons. Fit each line to the same patch of paper.
function lettering(line:string){
  let width=0
  const shapes=Array.from(line.toUpperCase(),letter=>{
    const x=width
    width+=letter===' '?10:".'I".includes(letter)?10:'WM'.includes(letter)?30:'LJES'.includes(letter)?20:22
    if(letter===' ')return ''
    const glyph=letter==='.'?'dot':letter==="'"?'apostrophe':letter
    return `<use href="#${glyph}" x="${x}"/>`
  })
  const scale=Math.min(1.18,335/width)
  return `<g fill="#142526" stroke="none" transform="translate(${326-width*scale/2} 55) skewX(-9) scale(${scale} 1)">${shapes.join('')}</g>`
}

function opening(){
  const svg=(name:string)=>readFileSync(new URL('./src/'+name+'.svg',import.meta.url),'utf8')
  const scenes=greetings.map(([id])=>`<g data-pal="${id}">${svg(id+'-loading')}</g>`)
  const lines=greetings.map(([id,name,line])=>
    `<g data-pal="${id}" data-line="${name} says “${line}”">${lettering(line)}</g>`)
  return svg('loading-frame').replace('<!-- players -->',scenes.join('')).replace('<!-- lines -->',lines.join(''))
}

// Keep the engine cached when the habitat and its shaders change.
export default defineConfig({
  define:{__HABITAT_ROUTES__:JSON.stringify(survey(habitat()))},
  server:{
    fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/tmp/**']},
    watch:{ignored:['**/tmp/**']},
  },
  plugins:[{
    // Inline art shares the document's reduced-motion setting.
    name:'loading-illustration',
    transformIndexHtml(html){
      return html.replace('<!-- loading illustration -->',opening())
    },
  },{
    name:'habitat-development-api',
    apply:'serve',
    async configureServer(server){
      const { PGlite }=await import('@electric-sql/pglite')
      const { initialize }=await import('./server/database.mjs')
      const { createApp }=await import('./server/app.mjs')
      const { clerkAuth }=await import('./server/auth.mjs')
      const env=loadEnv(server.config.mode,server.config.root,['NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY'])
      store=runtime.paludariumStore??={db:new PGlite('tmp/development.pglite'),users:0}
      store.users++
      const {db}=store
      await initialize(db)
      const api=createApp(db,false,clerkAuth(env))
      server.middlewares.use((req,res,next)=>{
        if(req.url?.startsWith('/api/'))api(req,res,next)
        else next()
      })
    },
    async closeBundle(){
      if(store && --store.users===0){
        await store.db.close()
        delete runtime.paludariumStore
      }
      store=undefined
    },
  }],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'save-validation', test: /[\\/]node_modules[\\/]zod[\\/]|[\\/]src[\\/]save\.ts$/ },
            { name: 'habitat-layout', test: /[\\/]world[\\/](habitat|canopy|trails|terrain|raceSalvage|mesh|space|fishData|patches|drainData|crabSites|fashionData)\.ts$/ },
            { name: 'swimmers', test: /[\\/]src[\\/](fishView|world[\\/](derby|derbyData|derbyModel|seahorse|raceCourse|outfall|particles|fish|fishPaint|fishModel|schoolData|schoolModel|campus|schoolSalvage|playground|academy|fieldTrips|speech|navigation|swim|crabModel|trapModel))\.ts$/ },
            { name: 'soundscape', test: /[\\/]src[\\/](sound|world[\\/]acoustics)\.ts$/ },
            { name: 'three-core', test: /three\.core\.js$/ },
            { name: 'three-renderer', test: /three\.module\.js$/ },
          ],
        },
      },
    },
  },
})
