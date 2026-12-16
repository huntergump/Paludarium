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

// Keep the engine cached when the habitat and its shaders change.
export default defineConfig({
  define:{__HABITAT_ROUTES__:JSON.stringify(survey(habitat()))},
  server:{
    fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/tmp/**']},
    watch:{ignored:['**/tmp/**']},
  },
  plugins:[{
    // The first paint needs no script or image request. Inline SVG also
    // shares the document's reduced-motion setting in every browser.
    name:'loading-illustration',
    transformIndexHtml(html){
      return html.replace('<!-- loading illustration -->',
        readFileSync(new URL('./src/gus-loading.svg',import.meta.url),'utf8'))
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
            { name: 'habitat-layout', test: /[\\/]world[\\/](habitat|canopy|trails|terrain|mesh|space|patches|drainData|crabSites|fashionData)\.ts$/ },
            { name: 'swimmers', test: /[\\/]src[\\/](fishView|world[\\/](fish|fishPaint|fishData|fishModel|schoolData|schoolModel|academy|fieldTrips|speech|navigation|swim|crabModel|trapModel))\.ts$/ },
            { name: 'soundscape', test: /[\\/]src[\\/](sound|world[\\/]acoustics)\.ts$/ },
            { name: 'three-core', test: /three\.core\.js$/ },
            { name: 'three-renderer', test: /three\.module\.js$/ },
          ],
        },
      },
    },
  },
})
