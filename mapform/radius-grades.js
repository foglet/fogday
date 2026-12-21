// MapLibre's within filter only accepts points and lines. Intersect actual
// street footprints off the UI thread so partial blocks follow the walk area.
importScripts('./polygon-clipping.min.js')
self.onmessage=async ({data:area})=>{
 try{
  const response=await fetch('./sf-grades-width.geojson?v=3')
  if(!response.ok)throw Error('Street footprints unavailable')
  const streets=await response.json()
  let west=Infinity,east=-Infinity,south=Infinity,north=-Infinity
  for(const poly of area)for(const [x,y] of poly[0]){
   west=Math.min(west,x);east=Math.max(east,x)
   south=Math.min(south,y);north=Math.max(north,y)
  }
  const features=[]
  for(const {geometry,properties} of streets.features){
   const parts=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates
   const candidates=parts.filter(([ring])=>!(
    ring.every(([x])=>x<west)||ring.every(([x])=>x>east)||
    ring.every(([,y])=>y<south)||ring.every(([,y])=>y>north)))
   if(!candidates.length)continue
   const coordinates=polygonClipping.intersection(candidates,area)
   if(coordinates.length)features.push({type:'Feature',properties,geometry:{type:'MultiPolygon',coordinates}})
  }
  postMessage({type:'FeatureCollection',features})
 }catch(error){postMessage({error:error.message})}
}
