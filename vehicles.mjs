// Exterior dimensions and procedural model estimates are in inches.
// Hood, driver, and shape details are estimates unless individually field-measured.
// Cone distances are reporting references. The game computes its own
// sightline from the modeled hood and seated eye so custom setups can use it too.
export const vehicles = [
  ["2023 Chevrolet Suburban",225.7,81.1,75.7,134.1,39,51,55,70,66,84,33,19,0.13,"suv",5858414,null,"https://www.gmenvolve.com/content/dam/gmenvolve/na/us/english/index/guides/02-pdfs/2023MY-GM-Fleet-Guide-US-iPDF.pdf"],
  ["2016 Cadillac Escalade",203.9,80.5,74.4,116,39,50,52,70,66,83,33,19,0.17,"suv",5794432,122,"https://www.cadillac.com/content/dam/cadillac/na/us/english/index/downloads/vehiclebrochures/brochures/2016/2016-cadillac-escalade-brochure.pdf"],
  ["2019 Ford F-150 SuperCrew",231.9,79.9,77.2,145,37.8,53,56,70,68,86,32,18,0.53,"pickup",11093817,115,"https://media.ford.com/content/dam/fordmedia/North%20America/US/product/2019/f-150/2019-F-150.pdf"],
  // Aftermarket lift, tire, hood and eye measurements are illustrative.
  ["Lifted Ford Super Duty",251,84,100,160,40,70,74,78,73,100,42,19.5,0.45,"pickup",0x26303a,null,"https://www.ford.com/trucks/super-duty/",true],
  ["2019 Ford Explorer",198.7,78.9,70,112.8,39,44,48,69,56,77,30,18,0.15,"suv",2909574,101,"https://media.ford.com/content/dam/fordmedia/North%20America/US/product/2019/explorer/2019-explorer.pdf"],
  ["2016 Jeep Renegade",166.6,74.2,66.5,101.2,32,40,43,64,48,62,28,17,0.1,"suv",13865792,85,"https://www.jeep.com/assets/pdf/2016_Jeep_Renegade_eBrochure.pdf"],
  ["2019 GMC Terrain",182.3,72.4,65.4,107.3,37,38,43,64,49,71,28,17,0.23,"suv",7824503,68,"https://gmauthority.com/blog/wp-content/uploads/2018/04/2019-GMC-Terrain-Order-Guide-Revised-April-27-2018.pdf"],
  ["2019 Honda Odyssey",203.2,78.5,68.3,118.1,39,34,42,69,45,71,28,18,0.1,"van",11581628,68,"https://hondanews.com/en-US/releases/release-3eff8d4ea13b4a169396647f4e298ea0-2019-honda-odyssey-specifications-features"],
  ["2014 Toyota Camry",189.2,71.7,57.9,109.3,37,30,36,63,56,76,26,16,0.24,"sedan",7574425,39,"https://pressroom.toyota.com/2014-toyota-camry-product-specs/"],
  ["2019 Subaru Forester",182.1,71.5,67.5,105.1,35,36,42,63,52,71,28,16,0.12,"suv",7701595,66,"https://www.subaru.com/services/vehicles/pdf/trimComparison/2019/FOR"],
  ["2019 Hyundai Tucson",176.4,72.8,64.8,105.1,34,36,41,63,49,69,27,17,0.21,"suv",5078163,64,"https://cdn.dealereprocess.org/cdn/brochures/hyundai/2019-tucson.pdf"],
  ["2019 Honda CR-V",180.6,73,66.1,104.7,36,35,41,65,52,72,28,17,0.2,"suv",9590090,54,"https://hondanews.com/en-US/releases/release-54f22367b7254cfbb14771b4caa5a654-2019-cr-v-specifications-features"]
].map(([name, length, width, height, wheelbase, frontAxle, hoodFront, hoodRear, hoodWidth, hoodLength, eyeSetback, tireDiameter, eyeOffset, rearSlope, body, color, cone, source, estimated=false]) => ({
  name, length, width, height, wheelbase, frontAxle, hoodFront, hoodRear, hoodWidth, hoodLength, eyeSetback, tireDiameter, eyeOffset, rearSlope, body, color, cone, source, estimated
}));

export const testSource = 'https://www.kidsandcars.org/news/millions-of-vehicles-have-unexpected-dangerous-front-blind-zone';
export const testChart = 'https://apps.oregonlegislature.gov/liz/2025R1/Downloads/CommitteeMeetingDocument/294191';
