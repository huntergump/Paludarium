// Each species chooses its feeding interval and the size of a meal.
export class Hunger {
  value:number
  private secondsToEmpty:number
  constructor(secondsToEmpty:number,initial=25){
    this.secondsToEmpty=secondsToEmpty
    this.value=initial
  }
  advance(seconds:number){
    this.value=Math.min(100,this.value+100*seconds/this.secondsToEmpty)
  }
  resume(value:number,elapsed:number){
    this.value=value
    this.advance(Math.min(60,Math.max(0,elapsed)))
  }
  feed(amount:number){
    this.value=Math.max(0,this.value-amount)
  }
}
