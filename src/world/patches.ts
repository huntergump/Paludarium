// IDs are stored in the habitat save. The lower boughs reach the outer bluffs.
export const pumpkinDoor={edge:22,t:.704}
export const farEnd={edge:29,t:.85}
export const landEdges=[0,1,2,3,4,5,9,10,11,12,17,18,21,22,23,24,25,28,29,30]
export const names=['Pip','Clover','Morse','Dot','Fennel','Trill','Kit','Juniper','Chai','Bramble',
  'Coda','Sprig','Polly','Brio','Basil','Minnow','Floss','Reed','Cedar','Peep','Sonnet','Chive','Lark','Ollie']
export const cricketName=(id:number)=>names[(id-1)%names.length]
export const cricketCount=6
export const patches=[
  {edge:18,t:.86,name:'Marigold'},
  {edge:18,t:.28,name:'Lemon balm'},
  {edge:0,t:.35,name:'Wood sorrel'},
  {edge:1,t:.37,name:'Sweet basil'},
  {edge:2,t:.58,name:'Water mint'},
  {edge:25,t:.28,name:'Red clover'},
  {edge:25,t:.86,name:'Nasturtium'},
  {edge:3,t:.46,name:'Fern tips'},
  {edge:5,t:.62,name:'Wild thyme'},
  {edge:4,t:.52,name:'Orchid buds'},
  {edge:29,t:.42,name:'Violet'},
  {edge:22,t:.26,name:'Chickweed'},
]
