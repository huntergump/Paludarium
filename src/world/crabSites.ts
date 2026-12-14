// Stable slot and edge order for saved shell games. Site slots are local
// to one territory. The first 17 edges and first 12 nodes are the cove.
export const sites=['Moss bank','Fern crown','Sand hollow','Reed island','Outer bluff'] as const
export const baseNodes=[[0,12,14,16,18],[3,13,15,17,19]] as const
export const coveEdges=17
export const outerEdges=7
export const edgeCount=coveEdges+2*outerEdges
