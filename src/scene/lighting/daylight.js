// Shared by both renderers, with one calibrated sun per weather preset.
export const skies={
  sunset:{period:0,alt:.145,fog:0xffc6ac,density:.00205,key:0xffd29a,strength:2.68,sky:0xfff3ed,ground:0x9887a3,fill:1.6},
  day:   {period:1,alt:.32,fog:0xc0def0,density:.0017,key:0xfff2d7,strength:2.82,sky:0xddeaff,ground:0xa3a4bc,fill:1.82},
  night: {period:2,alt:.228,fog:0x544677,density:.0022,key:0x9dbfff,strength:1.05,sky:0xb0c1ff,ground:0x79578d,fill:.98},
  rain:  {period:3,alt:.228,fog:0x435574,density:.00265,key:0x8fb7e5,strength:.77,sky:0x9ebcdf,ground:0x866897,fill:1.04}
}
const byPeriod=Object.values(skies).sort((a,b)=>a.period-b.period)
export const altitude=period=>(byPeriod[period]??skies.sunset).alt
export const sunVector=preset=>[.47,preset.alt,-.88]

// Register the tint on the material so artists can rename or regroup meshes
// without losing their day/night response. Order matches skies.period.
export function weatherTint(mesh,day,night,rain,sunset=0xffffff){
  mesh.material.userData.weatherTints=[sunset,day,night,rain]
  return mesh
}
