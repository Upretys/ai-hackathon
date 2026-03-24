import { OpportunityListItem, OpportunityShift } from "@/lib/types";

const shift = (
  id: string,
  dayOfWeek: number,
  start: string,
  end: string,
  slots: number,
  filled: number
): OpportunityShift => ({
  id,
  day_of_week: dayOfWeek,
  start_time: start,
  end_time: end,
  slots,
  slots_filled: filled
});

export const passaicSeedOpportunities: OpportunityListItem[] = [
  {
    id: "org-cumac",
    name: "CUMAC Food Pantry",
    address: "223 Ellison St, Paterson, NJ 07505",
    type: "volunteer",
    languages: ["en", "es"],
    bus_route: "Route 171",
    supervisor_name: "Elena Cruz",
    supervisor_phone: "+19735551101",
    requirements: "None",
    active: true,
    latitude: 40.9167,
    longitude: -74.1718,
    shifts: [shift("cumac-1", 1, "09:00", "13:00", 8, 3), shift("cumac-2", 3, "09:00", "13:00", 8, 5)]
  },
  {
    id: "org-evas",
    name: "Eva's Village",
    address: "393 Main St, Paterson, NJ 07501",
    type: "volunteer",
    languages: ["en", "es", "pt"],
    bus_route: "Route 72",
    supervisor_name: "Marcus Hall",
    supervisor_phone: "+19735551102",
    requirements: "Orientation required",
    active: true,
    latitude: 40.9152,
    longitude: -74.1711,
    shifts: [shift("evas-1", 2, "08:00", "12:00", 10, 6), shift("evas-2", 4, "08:00", "12:00", 10, 7)]
  },
  {
    id: "org-habitat",
    name: "Habitat for Humanity",
    address: "147 Hazel St, Clifton, NJ 07011",
    type: "volunteer",
    languages: ["en", "es"],
    bus_route: "Route 74",
    supervisor_name: "Natalia Soto",
    supervisor_phone: "+19735551103",
    requirements: "Closed-toe shoes",
    active: true,
    latitude: 40.8751,
    longitude: -74.1549,
    shifts: [shift("habitat-1", 6, "09:00", "14:00", 6, 2)]
  },
  {
    id: "org-oasis",
    name: "Oasis Haven Shelter",
    address: "205 Spruce St, Paterson, NJ 07501",
    type: "volunteer",
    languages: ["en", "es"],
    bus_route: "Route 703",
    supervisor_name: "Robert Flynn",
    supervisor_phone: "+19735551104",
    requirements: "Background check",
    active: true,
    latitude: 40.9138,
    longitude: -74.1671,
    shifts: [shift("oasis-1", 1, "10:00", "14:00", 5, 2), shift("oasis-2", 5, "10:00", "14:00", 5, 3)]
  },
  {
    id: "org-pccc",
    name: "Passaic County Community College",
    address: "1 College Blvd, Paterson, NJ 07505",
    type: "training",
    languages: ["en", "es", "fr"],
    bus_route: "Route 712",
    supervisor_name: "Dana Miller",
    supervisor_phone: "+19735551105",
    requirements: "Registration form",
    active: true,
    latitude: 40.9131,
    longitude: -74.1542,
    shifts: [shift("pccc-1", 1, "17:00", "20:00", 18, 9), shift("pccc-2", 3, "17:00", "20:00", 18, 12)]
  },
  {
    id: "org-goodwill",
    name: "Goodwill Industries",
    address: "29 Broadway, Paterson, NJ 07505",
    type: "paid",
    languages: ["en", "es", "it"],
    bus_route: "Route 72",
    supervisor_name: "J. Alvarez",
    supervisor_phone: "+19735551106",
    requirements: "Work permit docs",
    active: true,
    latitude: 40.9142,
    longitude: -74.1587,
    shifts: [shift("goodwill-1", 1, "09:00", "15:00", 7, 6), shift("goodwill-2", 4, "09:00", "15:00", 7, 5)]
  },
  {
    id: "org-cc",
    name: "Catholic Charities",
    address: "24 DeGrasse St, Paterson, NJ 07501",
    type: "volunteer",
    languages: ["en", "es", "pl"],
    bus_route: "Route 190",
    supervisor_name: "Ana Lopez",
    supervisor_phone: "+19735551107",
    requirements: "None",
    active: true,
    latitude: 40.9158,
    longitude: -74.1692,
    shifts: [shift("cc-1", 2, "10:00", "14:00", 6, 4)]
  },
  {
    id: "org-njcdc",
    name: "NJ Community Development Corp",
    address: "32 Spruce St, Paterson, NJ 07501",
    type: "training",
    languages: ["en", "es", "ru"],
    bus_route: "Route 703",
    supervisor_name: "Imran Khan",
    supervisor_phone: "+19735551108",
    requirements: "Intake interview",
    active: true,
    latitude: 40.9144,
    longitude: -74.1678,
    shifts: [shift("njcdc-1", 0, "11:00", "15:00", 9, 4), shift("njcdc-2", 3, "11:00", "15:00", 9, 7)]
  },
  {
    id: "org-library",
    name: "Paterson Public Library",
    address: "250 Broadway, Paterson, NJ 07501",
    type: "volunteer",
    languages: ["en", "es", "uk"],
    bus_route: "Route 171",
    supervisor_name: "Lina Petrov",
    supervisor_phone: "+19735551109",
    requirements: "Library orientation",
    active: true,
    latitude: 40.9163,
    longitude: -74.166,
    shifts: [shift("library-1", 2, "12:00", "16:00", 6, 3), shift("library-2", 5, "12:00", "16:00", 6, 4)]
  },
  {
    id: "org-salvation",
    name: "Salvation Army Paterson",
    address: "663 Main St, Paterson, NJ 07503",
    type: "volunteer",
    languages: ["en", "es", "pt"],
    bus_route: "Route 712",
    supervisor_name: "Carlos Mendes",
    supervisor_phone: "+19735551110",
    requirements: "None",
    active: true,
    latitude: 40.9198,
    longitude: -74.1808,
    shifts: [shift("salvation-1", 1, "09:00", "13:00", 8, 6), shift("salvation-2", 4, "09:00", "13:00", 8, 5)]
  }
];

export const createSeedDetail = (opportunity: OpportunityListItem) => {
  const totalSlots = opportunity.shifts.reduce((sum, item) => sum + item.slots, 0);
  const totalFilled = opportunity.shifts.reduce((sum, item) => sum + item.slots_filled, 0);
  const available = Math.max(0, totalSlots - totalFilled);
  return {
    ...opportunity,
    total_slots: totalSlots,
    total_filled: totalFilled,
    availability: `${available} slots available`
  };
};
