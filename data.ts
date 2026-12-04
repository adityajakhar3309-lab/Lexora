export const categories=['Exact','Near-exact','Semantic'] as const;
export type Kind=typeof categories[number];
export const sample=[
 {kind:'Exact',a:'Tree canopies lower surface temperatures by shading streets and buildings.',b:'Tree canopies lower surface temperatures by shading streets and buildings.',why:'Both passages use the same words in the same order.'},
 {kind:'Near-exact',a:'Native trees provide nesting sites for birds across the city.',b:'Native trees provide nesting sites for birds throughout the city.',why:'The phrase “across the city” becomes “throughout the city”. The surrounding wording is shared.'},
 {kind:'Semantic',a:'Vegetation cools its surroundings as moisture evaporates from leaves.',b:'When plants release water vapour, nearby air loses heat.',why:'Both describe evaporative cooling using different vocabulary. This example was paired by hand.'}
] as const;
export const sceneNames=['Awakening','Two Worlds','Analysis','Connection','Discovery'];
