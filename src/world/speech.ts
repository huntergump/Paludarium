type Tone='plain'|'startled'|'quiet'|'reply'

export type Line=string | readonly [string,...string[]]

// One transient line per speaker, timed by the habitat simulation.
export class Speech {
  text=''
  tone:Tone='plain'
  age=0
  duration=0
  important=false

  // A speaker remembers each cue independently. Keep the signature line
  // first and leave the simulation's random stream entirely untouched.
  private turns?:Map<string,number>
  choose(lines:Line){
    if(typeof lines==='string')return lines
    const turns=this.turns??=new Map()
    const index=(turns.get(lines[0])??0)%lines.length
    turns.set(lines[0],index+1)
    return lines[index]
  }

  say(text:Line,{duration=1.65,delay=0,tone='plain',important=false}:{duration?:number,delay?:number,tone?:Tone,important?:boolean}={}){
    this.text=this.choose(text)
    this.tone=tone
    this.age=-delay
    this.duration=duration
    this.important=important || tone==='startled'
  }

  get visible(){return !!this.text && this.age>=0}
  show(quiet:boolean,zoom:number){
    return this.visible && (!quiet || this.important || zoom>=3)
  }

  update(dt:number){
    if(!this.text)return
    this.age+=dt
    if(this.age>=this.duration)this.clear()
  }

  clear(){
    this.text=''
    this.age=0
  }
}
