// Stable order for the fish picker, race results and the radio leaderboard.
export const riders=[
  {name:'Pippa',meter:'Nervousness',look:'Bubblegum pink · Pearl rosettes',
    bio:'Checks the course twice, then checks who checked it. The nerves disappear as soon as the race starts.'},
  {name:'Dazzle',meter:'Arrogance',look:'Tangerine · Tiger bands',
    bio:'Rehearses victory speeches on every lap. A defeat takes the wind right out of that magnificent crest.'},
  {name:'Mamba',meter:'Mamba focus',look:'Electric violet · Turquoise spines',
    bio:'Trains through heckling and false alarms. Below 20% focus, even Mamba might join an ice drill. A race in progress always gets finished.'},
] as const

// Only adult residents can make a pick. No stakes or inventory changes.
export const pundits=['Gus','Octa','Gandalf','Ms. Marigold','Mr. Standish','Coach Pike'] as const
export const postTime=18.5
