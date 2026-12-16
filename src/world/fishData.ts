// The roster order is also the compact save order. All dimensions are based
// on nose-to-tail length (one world unit is 10 cm), excluding sensory threads.
const register = [
  ['Skiff','Marbled hatchetfish',2.8,'Surface','The would-be pilot','launch',2.45,5.1,0.125,-9,'Skims just below the surface, dips for a run-up and fans those wings on the climb.'],
  ['Ticker','Clown killifish',2.2,'Surface','The unpaid commentator','lookout',2.8,5.6,0.115,8,'Paces the waterline for the next fly catch. Stops mid-report to check the score.'],
  ['Postie','African butterflyfish',4.6,'Surface','The air-mail courier','wing',1.37,3.2,0.09,31,'Spreads both wings to coast, then rushes off as if a letter is already late.'],
  ['Zip','Zebra danio',3.1,'Midwater','The front-row scholar','sprint',3.6,5.6,0.145,2,'Always first to the front. Alternates quick spurts with a little expectant hover.'],
  ['Lumi','Neon tetra',2.5,'Midwater','The shy signal operator','flash',2.55,4.9,0.14,-4,'Tucks in close to other swimmers and rolls a flank into the light as a greeting.'],
  ['Kite','Harlequin rasbora',3.2,'Midwater','The formation choreographer','mirror',2.35,4.4,0.14,5,'Falls in beside another swimmer and tries to match every turn.'],
  ['Rivet','Panda cory',3.3,'Bed','The junk inventor','sift',1.92,4.25,0.13,-36,'Patters along the sand, nose down, looking for loose parts for the next invention.'],
  ['Slink','Banded kuhli loach',4.8,'Bed','The lone explorer','ribbon',1.78,3.1,0.105,18,'Threads through the low passages in long S-curves and slips away from crowds.'],
  ['Latch','Reticulated hillstream loach',3.5,'Rock','The double agent','cling',1.42,4.05,0.115,32,'Hugs the rocks, then darts between lookouts to keep tabs on the shell raids.'],
  ['Pell','Glass catfish',4.6,'Midwater','The disappearing act','ghost',1.54,3.1,0.105,-1,'Hangs almost motionless among the shoal. The whiskers usually give away the hiding place.'],
  ['Capers','Pea puffer',1.9,'Midwater','The relentless challenger','hover',2.25,4.2,0.055,4,'Sculls in place, backs up for a better look and takes off after a potential playmate.'],
  ['Velour','Peacock gudgeon',3.4,'Rock','The fashion columnist','display',1.75,3.9,0.125,12,'Glides out of cover, flares the tail and turns broadside for a proper fashion review.'],
  ['Jinks','Tiger barb',3.7,'Midwater','The lift operator','feint',2.76,5.35,0.165,-6,'Starts innocently, makes a sudden sideways feint, then slips away before anyone can object.'],
  ['Vera','Black skirt tetra',3.3,'Midwater','The corridor correspondent','eavesdrop',2.1,4.4,0.13,-28,'Sidles up to other fish for the latest news and peels away with the story.'],
  ['Topsy','Upside-down catfish',4.1,'Rock','The deadpan literalist','invert',1.92,3.8,0.13,23,'Patrols upside down under roots. Rolls upright now and then for comic effect.'],
  ['Buttons','Dwarf snowball pleco',4.2,'Rock','The keeper of lost property','graze',1.16,3.15,0.105,-31,'Checks one patch of rock at a time, pausing to inspect every speck of lost property.'],
  ['Marshal','Red-tailed black shark',5.1,'Bed','The self-appointed referee','patrol',2.3,3.5,0.16,38,'Sweeps the edge of the playground in long, deliberate patrols, then banks back.'],
  ['Loop','Dwarf chain loach',3.6,'Bed','The inclusive captain','relay',2.54,4.75,0.135,-20,'Picks out a neighbour and tries to start a little relay along the bottom.'],
  ['Halo','Discus',5.2,'Midwater','The theatrical understudy','bow',1.15,3.1,0.082,11,'Swings from edge-on to broadside, holds for applause and finishes with a bow.'],
  ['Sift','Bolivian ram',3.9,'Bed','The field archaeologist','dig',1.48,3.35,0.115,-12,'Pitches forward to sift the sand, then backs away to inspect the find.'],
  ['Kazoo','Sparkling gourami',2.6,'Surface','The sound-effects department','hum',1.78,3.4,0.102,-32,'Pauses under the surface, beating the fins in little double time bursts.'],
  ['Plumb','Hockeystick pencilfish',3.6,'Surface','The conscientious surveyor','measure',1.92,3.9,0.11,19,'Holds a steep nose-up angle to measure the world above the water.'],
  ['Docket','Elephantnose fish',5.4,'Bed','The amateur detective','probe',1.48,3.2,0.09,5,'Sweeps the sand with a flexible chin, then reverses along a promising trail.'],
  ['Aster','Celestial pearl danio',2.1,'Midwater','The pattern hunter','zigzag',3.06,5.35,0.138,27,'Traces little zigzags between imaginary constellations in the water.'],
  ['Ms. Marigold','Pearl gourami',10.8,'Far left','History · the incurable optimist','lecture',0.72,1.92,0.095,-48,'Keeps a gentle orbit around the west lectern. Greets passers-by with a dip of the head.'],
  ['Mr. Standish','Clouded archerfish',12,'Middle','Science · the permanent substitute','aim',0.83,2.12,0.117,2,'Leaves the lab for a careful upward sighting, then coasts back to the equipment.'],
  ['Coach Pike','Freshwater angelfish',10.2,'Far right','Survival · the exhausted drill coach','drill',0.82,2.25,0.093,46,'Inspects the eastern grounds in precise passes punctuated by sharp about-turns.'],
  ['Principal Stillwater','Female betta',6,'Office and patrol','The feared, quietly fair principal','inspect',1.44,2.87,0.125,-20,'Glides past the office, stops for a long look, then doubles back when least expected.'],
] as const

export const fishTypes=register.map(([name,species,cm,zone,role,style,pace,frequency,bend,home,habit],index)=>({
  index,name,species,cm,length:cm/10,zone,role,style,pace,frequency,bend,home,habit,
  adult:index>=24,
}))
export type FishType=typeof fishTypes[number]
