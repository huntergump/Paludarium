import type { Drain } from './drain.ts'
import { Vector3 } from 'three'
import type { Chameleon } from './chameleon.ts'
import type { Fashion } from './fashion.ts'
import { refuge } from './land.ts'

// Watch decisions already made by residents. Never steer their behaviour
// or consume a random number from the simulation to stage a shot.
export class AmbientDirector {
  private gandalf:Chameleon
  private fashion:Fashion
  private point=new Vector3()
  private time=0
  private key=''
  private started=0
  private until=0
  private cooldown=new Map<string,number>()
  private drain?:Drain
  constructor(gandalf:Chameleon,fashion:Fashion,drain?:Drain){
    this.drain=drain
    this.gandalf=gandalf
    this.fashion=fashion
  }

  reset(){
    this.key=''
    this.cooldown.clear()
  }

  private frame(key:string,point:Vector3,duration:number){
    if(this.key!==key){
      if(this.time<(this.cooldown.get(key)??0))return false
      // Give an established scene a few beats before another takes over.
      if(this.key && this.time<this.started+6)return false
      this.key=key
      this.started=this.time
      this.cooldown.set(key,this.time+duration+20)
    }
    if(this.time>=this.started+duration)return false
    this.point.copy(point)
    this.until=this.time+4
    return true
  }

  private choose(){
    const g=this.gandalf,{octa:o,game}=this.fashion.lagoon
    const garden=this.fashion.garden,p=garden?.pumpkin,deal=o.accomplice?.deal
    // The actual jab is too quick to pan across the tank. Start as the
    // shrimp finishes resting and stay with Gus through the dive.
    if(deal && (deal.state==='retreat' || (o.gus.crankiness>=72 && deal.rest<9)) &&
      this.frame('deal',o.gus.position,28))return
    if((o.act==='stalk'||o.act==='poke') && this.frame('prank',o.teasing?g.position:o.gus.position,32))return
    if(p && (p.mode==='stalk'||p.mode==='pounce'||p.bluff>0) && this.frame('rustle',p.position,12))return
    for(const c of game.pair){
      if(c.caged || c.loot!=='stolen')continue
      const home=game.paths.nodes[c.home]
      if(c.position.distanceToSquared(home)<24**2 && this.frame(c.name,home,24))return
    }
    const d=this.drain
    if(d){
      if(d.milo.beat==='climb' && this.frame('summit',d.milo.position,16))return
      if(d.mouse.beat==='search' && this.frame('lefty',d.mouse.position,13))return
      if(d.ditto.beat==='repair' && d.ditto.position.distanceToSquared(d.radio.antenna)<20 &&
        this.frame('receiver',d.ditto.position,10))return
    }
    if(o.jar?.found && !o.jar.eaten && this.frame('jar',o.jar.base,16))return
    if(g.branch.trail===refuge.trail && Math.abs(g.distance-refuge.at)<5 &&
      g.hat<1 && this.frame('blanket',g.position,16))return
    if(garden && p?.mode==='dine' && this.frame('lunch',garden.plots[p.choice],24))return
    for(const c of game.pair){
      if(c.job==='raid' && !c.caged && c.away && this.frame('raid'+c.name,c.position,14))return
    }
    if(o.act==='shrimp' && this.frame('shrimp',o.position,12))return
  }

  update(dt:number){
    if(dt>0){
      this.time+=dt
      if(this.time>this.until)this.key=''
      this.choose()
    }
    return this.drain?.radio.focus??(this.key?this.point:undefined)
  }
}
