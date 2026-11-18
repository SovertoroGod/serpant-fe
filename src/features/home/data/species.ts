export type SpeciesLabel =
  | 'banded_krait'
  | 'burmese_python'
  | 'cobra'
  | 'oriental_rat_snake'
  | 'reticulated_python'
  | 'russell_viper';

export interface SpeciesEntry {
  label: SpeciesLabel;
  commonName: string;
  scientificName: string;
  venomous: boolean;
  artIndex: 0 | 1 | 2 | 3 | 4 | 5;
  artClass: string;
  description: string;
  habitat: string;
  coexistence: string;
}

export const species: readonly SpeciesEntry[] = [
  {
    label: 'banded_krait',
    commonName: 'Banded krait',
    scientificName: 'Bungarus fasciatus',
    venomous: true,
    artIndex: 0,
    artClass: 'home-species-art-krait',
    description: 'A boldly banded snake that is mainly active at night and feeds largely on other snakes.',
    habitat: 'Woodlands, grasslands and agricultural habitats, including areas near water.',
    coexistence: 'Use a light when walking after dark and avoid reaching into concealed spaces. Give any snake room to move away; never approach or handle it.',
  },
  {
    label: 'burmese_python',
    commonName: 'Burmese python',
    scientificName: 'Python bivittatus',
    venomous: false,
    artIndex: 1,
    artClass: 'home-species-art-burmese-python',
    description: 'A large, powerful constrictor and capable swimmer that feeds on mammals and birds.',
    habitat: 'Forests, marshes and grasslands, often with access to water and sheltered resting places.',
    coexistence: 'Non-venomous does not mean safe to handle: large pythons can cause serious injury. Keep people and pets back and contact trained wildlife responders if help is needed.',
  },
  {
    label: 'cobra',
    commonName: 'Cobra',
    scientificName: 'Naja spp.',
    venomous: true,
    artIndex: 2,
    artClass: 'home-species-art-cobra',
    description: 'Cobra is a model category covering multiple species. These venomous snakes can spread a hood when threatened.',
    habitat: 'Varies by species, from forests and grasslands to drier scrub and cultivated landscapes.',
    coexistence: 'Do not approach, corner or provoke a cobra. Some species can spray venom toward the eyes; keep away and seek urgent medical care after a bite or eye exposure.',
  },
  {
    label: 'oriental_rat_snake',
    commonName: 'Oriental rat snake',
    scientificName: 'Ptyas mucosa',
    venomous: false,
    artIndex: 3,
    artClass: 'home-species-art-rat-snake',
    description: 'An agile, mainly daytime hunter that eats rodents, frogs and other small animals.',
    habitat: 'Grasslands, forest edges, wetlands and agricultural landscapes with shelter and prey.',
    coexistence: 'Observe without chasing or picking it up. Although non-venomous, it can bite defensively. Secure food waste to discourage rodents without disturbing snakes.',
  },
  {
    label: 'reticulated_python',
    commonName: 'Reticulated python',
    scientificName: 'Malayopython reticulatus',
    venomous: false,
    artIndex: 4,
    artClass: 'home-species-art-reticulated-python',
    description: 'A net-patterned constrictor and one of the longest snakes, with strength matched by swimming ability.',
    habitat: 'Tropical forests, wetlands and habitats near rivers or other water sources.',
    coexistence: 'Never attempt to capture or move a python. Non-venomous snakes can still cause serious injury; keep pets away and leave relocation to trained wildlife responders.',
  },
  {
    label: 'russell_viper',
    commonName: 'Russell’s viper',
    scientificName: 'Daboia russelii / D. siamensis',
    venomous: true,
    artIndex: 5,
    artClass: 'home-species-art-russells-viper',
    description: 'Heavy-bodied venomous vipers with oval markings. The model label does not distinguish Russell’s viper from the eastern Russell’s viper.',
    habitat: 'Open grasslands, scrub and agricultural habitats with ground cover and available prey.',
    coexistence: 'Watch where you step and never put bare hands into vegetation or debris. Stay back from a resting snake; stillness does not indicate safety.',
  },
];
