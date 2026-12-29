// FRONTEND ONLY — standalone frontend.
const referenceLocations = [
  ...["A1", "A2", "A3", "A4", "A5", "A6", "A8"].map((gate, i) => ({
    id: `gate-${gate.toLowerCase()}`,
    name: `Gate ${gate}`,
    category: "Gates",
    x: [295, 348, 401, 454, 507, 560, 613][i],
    y: 109,
    description:
      "Concourse A in the reference map. Confirm your assigned gate with your airline.",
  })),
  ...["B1", "B2", "B3", "B4", "B6", "B8"].map((gate, i) => ({
    id: `gate-${gate.toLowerCase()}`,
    name: `Gate ${gate}`,
    category: "Gates",
    x: [758, 777, 810, 832, 853, 899][i],
    y: [167, 188, 235, 266, 298, 366][i],
    description:
      "Concourse B in the reference map. Confirm your assigned gate with your airline.",
  })),
  ...["C1", "C2", "C3", "C4", "C7", "C5", "C8"].map((gate, i) => ({
    id: `gate-${gate.toLowerCase()}`,
    name: `Gate ${gate}`,
    category: "Gates",
    x: [163, 147, 133, 119, 93, 76, 47][i],
    y: [192, 223, 255, 286, 344, 375, 444][i],
    description:
      "Concourse C in the reference map. Confirm your assigned gate with your airline.",
  })),
  {
    id: "security-screening",
    name: "Security Checkpoint",
    category: "Services",
    description: "Security checkpoint shown above the Departures Hall.",
    aliases: ["security", "passport-control-dep"],
  },
  {
    id: "baggage-services",
    name: "Baggage Services",
    category: "Services",
    description:
      "Baggage assistance beside the Arrivals Hall in the reference map.",
    aliases: ["baggage-claim"],
  },
  {
    id: "food-west-wing",
    name: "Food & Beverages",
    category: "Services",
    description: "Dining icon to the west of the Departures Hall.",
    aliases: ["cafe-dep", "cafe-arr", "food-dep", "food-lounges"],
  },
  {
    id: "restroom-dep-west",
    name: "Restrooms",
    category: "Facilities",
    description: "Restrooms beside the Departures Hall in the reference map.",
    aliases: [
      "restrooms",
      "restroom-arr-west",
      "restroom-arr-east",
      "restroom-dep-east",
    ],
  },
  {
    id: "medical-arr",
    name: "Medical Services",
    category: "Facilities",
    description: "Medical assistance on the east side of the terminal.",
    aliases: ["medical-dep", "medical"],
  },
  {
    id: "info-desk",
    name: "Information",
    category: "Services",
    description: "Information desks on the west side of Departures.",
    aliases: ["info-desk-dep", "info-desk-arr", "service-info-desks"],
  },
  {
    id: "duty-free-main",
    name: "Duty Free",
    category: "Services",
    description: "Shopping on the west side of Departures.",
    aliases: ["duty-free-zone", "shops-west-wing", "service-duty-free"],
  },
  {
    id: "departures-hall",
    name: "Departures Hall",
    category: "Services",
    description:
      "Departures area between security and arrivals in the reference map.",
  },
  {
    id: "arrivals-hall",
    name: "Arrivals Hall",
    category: "Services",
    description:
      "Arrivals area beside baggage claim and the main entrance in the reference map.",
  },
  {
    id: "main-entrance",
    name: "Main Entrance",
    category: "Facilities",
    description: "Entrance between the terminal and parking.",
    aliases: [
      "entrance-departures-a",
      "entrance-departures-b",
      "entrance-arrivals-a",
      "entrance-arrivals-b",
    ],
  },
  {
    id: "parking-p1",
    name: "Parking P1 · Short Stay",
    category: "Facilities",
    description: "Short-stay parking area in the supplied illustration.",
  },
  {
    id: "parking-p2",
    name: "Parking P2 · Long Stay",
    category: "Facilities",
    description: "Long-stay parking area in the supplied illustration.",
  },
];
referenceLocations.push(
  {
    id: "taxi-rank",
    name: "Taxi",
    category: "Facilities",
    description:
      "Taxi pickup outside the main entrance. Confirm local pickup arrangements at the terminal.",
  },
  {
    id: "bus-stop",
    name: "Bus",
    category: "Facilities",
    description:
      "Bus pickup outside the main entrance. Check routes and schedules with the transport operator.",
  },
);
const referenceWalkMinutes = {
  "security-screening": 3,
  "baggage-services": 5,
  "food-west-wing": 4,
  "restroom-dep-west": 6,
  "medical-arr": 5,
};
function referenceLocation(id) {
  return referenceLocations.find(
    (l) => l.id === id || l.aliases?.includes(id || ""),
  );
}
// The plan, model and HTML pins use the same facility locations.
// Each entry gives the floor coordinates and the height of the object under the pin.
const facilities = {
  "security-screening": [477,190,30],
  "baggage-services": [639,366,20],
  "food-west-wing": [251,310,25],
  "restroom-dep-west": [688,251,25],
  "medical-arr": [688,315,25],
  "info-desk": [307,308,20],
  "duty-free-main": [251,248,25],
  "departures-hall": [470,245,31],
  "arrivals-hall": [470,391,29],
  "main-entrance": [470,455,22],
  "taxi-rank": [364,545,7],
  "bus-stop": [580,545,7],
  "parking-p1": [300,661,5],
  "parking-p2": [638,661,5],
  "service-lounges": [251,188,25],
  "service-prayer-rooms": [688,188,25],
  "service-currency-exchange": [251,378,25],
  "service-car-rental": [688,380,25],
  "service-atms": [257,423,18],
  "service-accessibility": [640,282,18],
  "service-wifi": [522,317,18],
  "service-charging-stations": [612,221,14],
};
const baggageBelts = [338,400,540,602].map((x,index) => ({
  id: "baggage-claim-" + (index+1),
  name: "Baggage Belt " + (index+1),
  category: "Services",
  description: "Baggage claim carousel in the Arrivals Hall.",
  x, y:383, height:28, belt:index+1,
}));
referenceLocations.push(...baggageBelts);
for (const place of referenceLocations) {
  const site = facilities[place.id];
  if (site) [place.x,place.y,place.height] = site;
}
const serviceAliases = {
  "cedar-lounge": "service-lounges",
  "prayer-rooms-muslim": "service-prayer-rooms",
  "exchange-arrivals": "service-currency-exchange",
  "medical-arrivals": "medical-arr",
  "pickup-curb": "service-car-rental",
  "car-park-p1": "parking-p1",
};
const canonicalMarkers = {
  dining: "food-west-wing",
  medical: "medical-arr",
  "duty-free": "duty-free-main",
  "info-desks": "info-desk",
  restrooms: "restroom-dep-west",
  "baggage-services": "baggage-services",
  parking: "parking-p1",
  "ground-transport": "taxi-rank",
};
const serviceMapId = (service) =>
  canonicalMarkers[service.id] || `service-${service.id}`;
function serviceMapLocations(services) {
  return services
    .filter(service => !canonicalMarkers[service.id])
    .map(service => {
      const site = facilities[serviceMapId(service)];
      const anchor = referenceLocation(service.locationId) || referenceLocation(
        service.floor === "arrivals" ? "arrivals-hall" :
        service.floor === "parking" ? "parking-p1" : "departures-hall"
      );
      const [x,y,height] = site || [anchor.x, anchor.y, anchor.height];
      return {
        id: serviceMapId(service),
        name: service.title,
        category: "Services",
        x, y, height,
        description: `${service.location}. ${service.description}`,
        serviceIcon: service.icon,
        serviceColor: service.color,
      };
    });
}
export {
  facilities, serviceAliases, baggageBelts,
  referenceLocations,
  referenceWalkMinutes,
  referenceLocation,
  serviceMapId,
  serviceMapLocations,
};
