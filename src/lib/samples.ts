export interface SampleLesson {
  id: string;
  title: string;
  subject: string;
  text: string;
}

export const SAMPLE_LESSONS: SampleLesson[] = [
  {
    id: 'photosynthesis',
    title: 'Photosynthesis & Plant Energy',
    subject: 'Biology',
    text: `Photosynthesis is the biochemical process by which green plants, algae, and certain bacteria convert light energy into chemical energy stored in glucose. Inside plant leaves, specialized organelles called chloroplasts contain a green pigment known as chlorophyll, which absorbs primarily red and blue wavelengths of sunlight while reflecting green light.

During the light-dependent reactions, chlorophyll captures solar energy and uses it to split water molecules absorbed through the roots. This reaction releases oxygen gas as a byproduct into the atmosphere through microscopic pores on the underside of leaves called stomata. Simultaneously, plants draw carbon dioxide from the air through those same stomata.

In the subsequent light-independent stage, often termed the Calvin cycle, the plant combines hydrogen from the split water molecules with carbon dioxide to synthesize glucose, a simple sugar. Plants immediately utilize some of this glucose for cellular respiration to power growth and reproduction, and store the remainder as starch in roots, stems, and seeds.`,
  },
  {
    id: 'water-cycle',
    title: 'Earth’s Water Cycle',
    subject: 'Earth Science',
    text: `Earth’s water moves continuously between the oceans, atmosphere, and land in a closed loop called the hydrologic cycle. Solar radiation heats liquid water in oceans, lakes, and rivers, driving evaporation—the phase change from liquid water into invisible water vapor that rises into the atmosphere. Plants also release water vapor through microscopic leaf pores in a process called transpiration.

As warm water vapor ascends to higher, colder altitudes, it cools and undergoes condensation, transforming back into tiny liquid droplets or ice crystals suspended around dust particles to form clouds. When these droplets collide and coalesce until they become too heavy for rising air currents to support, gravity pulls them downward as precipitation, including rain, snow, sleet, or hail.

Upon reaching the land surface, some precipitation flows across the ground as surface runoff into streams and rivers that eventually return to the sea. Another portion seeps into soil and permeable rock layers through infiltration, replenishing underground aquifers that slowly discharge back into springs and oceans over months or centuries.`,
  },
  {
    id: 'fractions',
    title: 'Understanding Equivalent Fractions',
    subject: 'Mathematics',
    text: `A fraction represents a part of a whole or a division of a quantity into equal shares. The bottom number, called the denominator, tells how many equal parts make up one whole unit. The top number, called the numerator, counts how many of those equal parts are selected.

Two fractions are called equivalent when they represent the exact same proportion of a whole even though their numerators and denominators look different. For example, cutting a rectangular bar into 2 equal pieces and shading 1 piece gives the fraction 1/2. Cutting an identical bar into 4 equal pieces and shading 2 pieces gives 2/4, which covers the exact same total area as 1/2.

To generate an equivalent fraction mathematically, multiply or divide both the numerator and the denominator by the same nonzero whole number. Multiplying 1/2 by 3/3 produces 3/6 because multiplying by 3/3 is equivalent to multiplying by 1, preserving the value of the fraction while subdividing each original part into smaller equal pieces.`,
  },
];
