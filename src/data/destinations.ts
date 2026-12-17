import type { Destination } from '../types'

export const HERO_BANNER_IMAGE = '/images/hero-travel.jpg'

export const DESTINATIONS: Destination[] = [
  {
    id: 'ooty',
    name: 'Ooty',
    region: 'Tamil Nadu, India',
    category: 'Mountains',
    tags: ['Mountains', 'Nature'],
    image: '/images/destinations/ooty.jpg',
    fallbackGradient: 'from-emerald-600 to-teal-800',
    summary: 'Misty Nilgiri hills, sprawling tea estates, and heritage toy-train viewpoints.',
    bestTime: 'October – June',
    estimatedDailyBudget: 3500,
    highlights: ['Government Botanical Garden', 'Nilgiri Mountain Railway', 'Doddabetta Peak', 'Ooty Lake'],
    coordinates: { lat: 11.4102, lng: 76.695, mapX: 28, mapY: 58 },
    sampleDays: [
      {
        activities: [
          { name: 'Nilgiri Mountain Railway scenic ride', hours: 3, cost: 600 },
          { name: 'Government Botanical Garden walk', hours: 2, cost: 200 },
          { name: 'Evening boating at Ooty Lake', hours: 2, cost: 450 },
        ],
      },
      {
        activities: [
          { name: 'Doddabetta Peak sunrise viewpoint', hours: 2, cost: 150 },
          { name: 'Tea Museum & plantation tour', hours: 2, cost: 350 },
          { name: 'Pykara Waterfalls & pine forest trail', hours: 3, cost: 500 },
        ],
      },
    ],
  },
  {
    id: 'kodaikanal',
    name: 'Kodaikanal',
    region: 'Tamil Nadu, India',
    category: 'Nature',
    tags: ['Nature', 'Mountains'],
    image: '/images/destinations/kodaikanal.jpg',
    fallbackGradient: 'from-sky-600 to-indigo-800',
    summary: 'Princess of Hill Stations known for star-shaped lakes, pine trails, and valley cliffs.',
    bestTime: 'September – May',
    estimatedDailyBudget: 3200,
    highlights: ['Kodaikanal Lake', 'Coaker’s Walk', 'Pillar Rocks', 'Pine Forest'],
    coordinates: { lat: 10.2381, lng: 77.4892, mapX: 33, mapY: 68 },
    sampleDays: [
      {
        activities: [
          { name: 'Morning stroll along Coaker’s Walk', hours: 2, cost: 100 },
          { name: 'Rowing & cycling around Kodaikanal Lake', hours: 2, cost: 400 },
          { name: 'Bryant Park botanical visit', hours: 1.5, cost: 120 },
        ],
      },
      {
        activities: [
          { name: 'Pillar Rocks & Guna Caves viewpoint', hours: 2.5, cost: 250 },
          { name: 'Pine Forest photography trail', hours: 2, cost: 100 },
          { name: 'Silver Cascade Falls stopover', hours: 1, cost: 100 },
        ],
      },
    ],
  },
  {
    id: 'kerala',
    name: 'Kerala',
    region: 'Alleppey & Munnar, India',
    category: 'Nature',
    tags: ['Nature', 'Beaches', 'Restaurants'],
    image: '/images/destinations/kerala.jpg',
    fallbackGradient: 'from-teal-600 to-emerald-900',
    summary: 'Serene backwater houseboats, spice gardens, and lush coconut-lined lagoons.',
    bestTime: 'September – March',
    estimatedDailyBudget: 4800,
    highlights: ['Alleppey Backwaters', 'Munnar Tea Hills', 'Fort Kochi', 'Marari Beach'],
    coordinates: { lat: 9.4981, lng: 76.3388, mapX: 25, mapY: 74 },
    sampleDays: [
      {
        activities: [
          { name: 'Alleppey traditional houseboat cruise', hours: 5, cost: 3500 },
          { name: 'Traditional Kerala Sadya lunch', hours: 1.5, cost: 450 },
          { name: 'Sunset walk at Alappuzha Beach', hours: 1.5, cost: 100 },
        ],
      },
      {
        activities: [
          { name: 'Fort Kochi heritage & Chinese fishing nets', hours: 3, cost: 300 },
          { name: 'Mattancherry Spice Market exploration', hours: 2, cost: 250 },
          { name: 'Kathakali cultural evening show', hours: 2, cost: 600 },
        ],
      },
    ],
  },
  {
    id: 'goa',
    name: 'Goa',
    region: 'West Coast, India',
    category: 'Beaches',
    tags: ['Beaches', 'Historical', 'Restaurants'],
    image: '/images/destinations/goa.jpg',
    fallbackGradient: 'from-amber-500 to-rose-600',
    summary: 'Golden sunsets, Portuguese-era forts, vibrant coastal cafes, and calm southern coves.',
    bestTime: 'November – February',
    estimatedDailyBudget: 4500,
    highlights: ['Fort Aguada', 'Palolem Beach', 'Fontainhas Latin Quarter', 'Chapora Fort'],
    coordinates: { lat: 15.2993, lng: 74.124, mapX: 20, mapY: 50 },
    sampleDays: [
      {
        activities: [
          { name: 'Fontainhas heritage Latin Quarter walk', hours: 2, cost: 200 },
          { name: 'Fort Aguada coastal ramparts tour', hours: 2, cost: 250 },
          { name: 'Sunset shoreline dinner in North Goa', hours: 2.5, cost: 1200 },
        ],
      },
      {
        activities: [
          { name: 'Palolem Beach kayaking & cove relaxation', hours: 3, cost: 800 },
          { name: 'Cabo de Rama cliff viewpoint', hours: 2, cost: 200 },
          { name: 'Local Goan seafood tasting', hours: 2, cost: 900 },
        ],
      },
    ],
  },
  {
    id: 'manali',
    name: 'Manali',
    region: 'Himachal Pradesh, India',
    category: 'Adventure',
    tags: ['Adventure', 'Mountains', 'Nature'],
    image: '/images/destinations/manali.jpg',
    fallbackGradient: 'from-blue-600 to-slate-800',
    summary: 'Alpine Himalayan valleys, cedar forests, riverside cafes, and high-altitude passes.',
    bestTime: 'March – June & Oct – Jan',
    estimatedDailyBudget: 4200,
    highlights: ['Solang Valley', 'Hadimba Devi Temple', 'Old Manali Cafes', 'Atal Tunnel'],
    coordinates: { lat: 32.2432, lng: 77.1892, mapX: 30, mapY: 22 },
    sampleDays: [
      {
        activities: [
          { name: 'Hadimba Devi Temple cedar forest visit', hours: 2, cost: 150 },
          { name: 'Old Manali riverside cafe trail', hours: 2.5, cost: 700 },
          { name: 'Mall Road evening market stroll', hours: 2, cost: 400 },
        ],
      },
      {
        activities: [
          { name: 'Solang Valley mountain cable car & adventure', hours: 4, cost: 1500 },
          { name: 'Atal Tunnel & Sissu scenic drive', hours: 3, cost: 1200 },
        ],
      },
    ],
  },
  {
    id: 'paris',
    name: 'Paris',
    region: 'Île-de-France, France',
    category: 'Historical',
    tags: ['Historical', 'Restaurants', 'Hotels'],
    image: '/images/destinations/paris.jpg',
    fallbackGradient: 'from-indigo-600 to-purple-800',
    summary: 'Iconic architecture, world-class museums, Seine river promenades, and artisan bakeries.',
    bestTime: 'April – June & Sept – Oct',
    estimatedDailyBudget: 12500,
    highlights: ['Eiffel Tower', 'Louvre Museum', 'Montmartre', 'Seine River Cruise'],
    coordinates: { lat: 48.8566, lng: 2.3522, mapX: 60, mapY: 28 },
    sampleDays: [
      {
        activities: [
          { name: 'Trocadéro & Eiffel Tower promenade', hours: 2.5, cost: 2800 },
          { name: 'Seine River sightseeing cruise', hours: 1.5, cost: 1600 },
          { name: 'Le Marais bakery & neighborhood walk', hours: 2, cost: 1200 },
        ],
      },
      {
        activities: [
          { name: 'Louvre Museum gallery highlights', hours: 3.5, cost: 2100 },
          { name: 'Tuileries Garden & Musée d’Orsay exterior', hours: 2, cost: 400 },
          { name: 'Montmartre & Sacré-Cœur sunset view', hours: 2.5, cost: 1000 },
        ],
      },
    ],
  },
  {
    id: 'bali',
    name: 'Bali',
    region: 'Indonesia',
    category: 'Beaches',
    tags: ['Beaches', 'Nature', 'Adventure', 'Hotels'],
    image: '/images/destinations/bali.jpg',
    fallbackGradient: 'from-lime-600 to-teal-700',
    summary: 'Emerald terraced rice paddies, dramatic ocean cliffs, sacred temples, and island wellness.',
    bestTime: 'April – October',
    estimatedDailyBudget: 7500,
    highlights: ['Tegallalang Rice Terraces', 'Uluwatu Temple', 'Ubud Monkey Forest', 'Nusa Penida'],
    coordinates: { lat: -8.3405, lng: 115.092, mapX: 78, mapY: 72 },
    sampleDays: [
      {
        activities: [
          { name: 'Tegallalang Rice Terraces morning walk', hours: 2.5, cost: 800 },
          { name: 'Ubud Art Market & Sacred Forest trail', hours: 3, cost: 1100 },
          { name: 'Balinese organic cafe tasting', hours: 1.5, cost: 900 },
        ],
      },
      {
        activities: [
          { name: 'Uluwatu cliffside temple & coastal trail', hours: 3, cost: 1000 },
          { name: 'Jimbaran Bay sunset beach dinner', hours: 2, cost: 1800 },
        ],
      },
    ],
  },
]

export function findDestinationByName(name: string): Destination | undefined {
  const normalized = name.trim().toLowerCase()
  return DESTINATIONS.find(
    d => d.name.toLowerCase() === normalized || normalized.includes(d.name.toLowerCase()),
  )
}
