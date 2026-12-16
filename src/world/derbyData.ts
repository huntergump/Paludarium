// Stable order for the fish picker, race results and the radio leaderboard.
export const riders=[
  {name:'Pippa',meter:'Nervousness',look:'Bubblegum pink · Pearl rosettes',
    bio:'Counts three breaths through the tire to settle her nerves. Encouragement helps her keep count. The jitters vanish at the bell.'},
  {name:'Dazzle',meter:'Arrogance',look:'Tangerine · Tiger bands',
    bio:'Loves an audience. A victory twirl feeds that ego. Quiet practice keeps it in check, especially after a loss.'},
  {name:'Mamba',meter:'Mamba focus',look:'Electric violet · Turquoise spines',
    bio:'Trains through heckling and false alarms. Below 20% focus, even Mamba might join an ice drill. A race in progress always gets finished.'},
] as const

// Only adult residents can make a pick. No stakes or inventory changes.
export const pundits=['Gus','Octa','Gandalf','Ms. Marigold','Mr. Standish','Coach Pike'] as const
export const postTime=18.5
