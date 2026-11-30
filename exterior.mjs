// Model-year brochures and exterior photos guide the trim identifiers. The
// educational comparison depends on players recognizing the cars they see
// on the street, even when the same mesh-building tools generate them.
export const exterior = {
  '2023 Chevrolet Suburban': {grille:'chevrolet', lamps:'split', tail:'tall', roof:[.18,.93,.91], shoulder:.87, rails:true, chrome:0xbbbfc0},
  '2016 Cadillac Escalade': {grille:'shield', lamps:'vertical', tail:'blade', roof:[.18,.91,.91], shoulder:.92, rails:true, chrome:0xd5d6d6},
  '2019 Ford F-150 SuperCrew': {grille:'ford', lamps:'bracket', tail:'truck', roof:[.22,.88,.89], shoulder:.90, rails:false, chrome:0xe1e1df},
  'Lifted Ford Super Duty': {grille:'ford', lamps:'bracket', tail:'truck', roof:[.15,.94,.94], shoulder:.97, rails:false, chrome:0xa6acb1, lifted:true},
  '2019 Ford Explorer': {grille:'mesh', lamps:'wing', tail:'horizontal', roof:[.23,.84,.88], shoulder:.92, rails:true, chrome:0xaeb7bb},
  '2016 Jeep Renegade': {grille:'slots', lamps:'round', tail:'cross', roof:[.17,.91,.93], shoulder:.89, rails:true, chrome:0x919397},
  '2019 GMC Terrain': {grille:'gmc', lamps:'hook', tail:'hook', roof:[.25,.86,.88], shoulder:.86, rails:true, chrome:0xbbbfc2},
  '2019 Honda Odyssey': {grille:'honda', lamps:'sweep', tail:'wideHook', roof:[.21,.93,.95], shoulder:.93, rails:false, chrome:0xc0c5c8},
  '2014 Toyota Camry': {grille:'camry', lamps:'sweep', tail:'wide', roof:[.28,.71,.86], shoulder:.83, rails:false, chrome:0xc3c4c4},
  '2019 Subaru Forester': {grille:'hex', lamps:'wing', tail:'hook', roof:[.22,.88,.90], shoulder:.87, rails:true, chrome:0xaab0af},
  '2019 Hyundai Tucson': {grille:'cascade', lamps:'sweep', tail:'slim', roof:[.26,.81,.85], shoulder:.84, rails:true, chrome:0xabafb4},
  '2019 Honda CR-V': {grille:'honda', lamps:'wing', tail:'pillar', roof:[.26,.84,.87], shoulder:.89, rails:true, chrome:0xc1c8ce}
};

export const lampShapes = {
  split:[[.29,.94],[.45,.93],[.47,.89],[.30,.89],[.32,.82],[.44,.84],[.45,.77],[.33,.76]],
  vertical:[[.345,.958],[.419,.945],[.424,.623],[.392,.554],[.364,.588],[.363,.721]],
  bracket:[[.294,.93],[.454,.93],[.46,.70],[.38,.67],[.36,.72],[.416,.75],[.407,.85],[.306,.85]],
  wing:[[.255,.91],[.448,.96],[.469,.892],[.411,.82],[.279,.85]],
  hook:[[.285,.94],[.45,.95],[.462,.76],[.414,.76],[.40,.867],[.301,.873]],
  sweep:[[.255,.85],[.457,.97],[.457,.89],[.41,.825],[.302,.815]]
};
export const rearShapes = {
  blade:[[.407,.98],[.456,.98],[.459,.48],[.419,.49]],
  tall:[[.369,.79],[.466,.82],[.457,.53],[.385,.52],[.391,.61]],
  truck:[[.385,.82],[.465,.84],[.465,.50],[.387,.48],[.388,.54],[.428,.55],[.428,.73],[.385,.73]],
  horizontal:[[.267,.79],[.464,.83],[.462,.70],[.303,.69]],
  cross:[[.315,.83],[.465,.83],[.465,.62],[.315,.62]],
  hook:[[.307,.79],[.469,.84],[.462,.64],[.373,.62],[.373,.67],[.418,.70],[.407,.76]],
  wideHook:[[.255,.76],[.467,.85],[.461,.68],[.392,.61],[.354,.62],[.38,.68],[.284,.69]],
  wide:[[.227,.86],[.457,.95],[.464,.77],[.394,.70],[.244,.75]],
  slim:[[.282,.77],[.468,.83],[.467,.75],[.322,.69]],
  pillar:[[.275,.77],[.416,.77],[.424,.98],[.469,.97],[.464,.67],[.31,.68]]
};
