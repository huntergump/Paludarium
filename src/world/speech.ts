type Tone='plain'|'startled'|'quiet'|'reply'

// One transient line per speaker, timed by the habitat simulation.
export class Speech {
  text=''
  tone:Tone='plain'
  age=0
  duration=0

  say(text:string,{duration=1.65,delay=0,tone='plain'}:{duration?:number,delay?:number,tone?:Tone}={}){
    this.text=text
    this.tone=tone
    this.age=-delay
    this.duration=duration
  }

  get visible(){return !!this.text && this.age>=0}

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
