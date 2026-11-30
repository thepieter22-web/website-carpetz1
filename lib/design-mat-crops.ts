/**
 * Waar de mat op elke productfoto staat (1000 × 1000 px, witte achtergrond), zonder de rafelige rand:
 * [x, y, breedte, hoogte] in fotopixels. De voorvertoning toont precies dit deel, vergroot tot de gekozen maat.
 * Gemeten uit de foto's (niet-witte pixels, 6 px marge voor de rafelrand); bij nieuwe foto's opnieuw meten.
 */
export const DESIGN_MAT_CROPS: Record<string, [number, number, number, number]> = {
  'argyle-zonsondergang': [210, 40, 580, 915],
  'bloom-framboos': [212, 46, 577, 907],
  'chevron-oranje-blauw': [212, 50, 576, 902],
  'coral-bordeaux': [210, 48, 579, 904],
  'diabolo-oudroze': [211, 47, 577, 906],
  'disco-pastel': [210, 48, 579, 904],
  'hypnose-framboos': [211, 48, 577, 905],
  'hypnose-olijf': [211, 48, 577, 904],
  'indigo-indigo': [211, 49, 577, 903],
  'jaguar-jungle': [211, 46, 577, 907],
  'kubik-blauw-rood': [211, 49, 578, 903],
  'marina-zand': [210, 48, 580, 906],
  'myosotis-nachtblauw': [212, 49, 576, 902],
  'nouveau-korenbloem': [211, 49, 578, 903],
  'riviera-marine': [209, 47, 581, 905],
  'safari-karamel': [211, 48, 578, 904],
  'sirena-groen': [211, 48, 577, 904],
  'terra-terracotta': [210, 49, 579, 903],
  'toco-tropisch': [210, 48, 578, 903],
  'tropicana-perzik': [210, 48, 579, 905],
  'zebra-blush': [210, 48, 579, 904],
}
