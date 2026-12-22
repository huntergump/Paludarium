// Sample actual display intervals, including GPU back pressure. A brief
// hitch on its own should never cause a drawing-buffer reallocation.
export class FramePace {
  private level=0
  private next=0
  private start=0
  private frames=0
  private callbacks=0
  private steady=0
  private active=false

  get scale(){return this.level===0?1:this.level===1?.84:.70}
  get target(){return this.level===3?30:60}

  reset(){
    this.start=this.frames=this.callbacks=this.next=this.steady=0
  }

  due(now:number,mobile:boolean){
    if(!mobile){
      if(this.active){
        this.active=false
        this.level=0
        this.reset()
      }
      return true
    }
    this.active=true
    if(!this.start || now-this.next>500){
      this.reset()
      this.start=this.next=now
    }
    this.callbacks++
    if(now+1<this.next)return false
    const elapsed=now-this.start
    if(elapsed>=2000){
      const ms=elapsed/this.frames
      if(this.level<3 && ms>21){
        this.level++
        this.steady=0
      }else if(this.level>0){
        // At 30 Hz use the intervening display callbacks to tell whether
        // a faster cadence is available. Recover one step at a time.
        const spare=this.level===3?elapsed/this.callbacks<19:ms<17.6
        this.steady=spare?this.steady+1:0
        if(this.steady>=8){
          this.level--
          this.steady=0
        }
      }
      this.start=now
      this.frames=this.callbacks=0
    }
    // Keep fractional display intervals on 90/120 Hz phones. If frames
    // already arrive slowly, never wait for an extra refresh to catch up.
    const step=1000/this.target
    this.next=Math.max(this.next+step,now+step*.5)
    this.frames++
    return true
  }
}
