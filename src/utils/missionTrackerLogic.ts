import type {
  ChapterFilterScope,
  ChapterFilterValue,
  GtadbSection,
  GtadbWorldPoint,
  LeonidaRegionId,
  StoryChapterNumber,
} from '../types/map.ts';
import {
  type ElevationGrid,
  findSectionAtPoint,
  sampleElevationMeters,
} from './gtadbGeo.ts';
import { buildWikigtaviMissionUrl } from './wikigtaviSource.ts';

export interface MissionObjective {
  id: string;
  label: string;
  detail: string;
}

export interface StoryMissionSpec {
  id: string;
  code: string;
  title: string;
  chapter: StoryChapterNumber;
  regionId: LeonidaRegionId;
  regionLabel: string;
  county: string;
  district: string;
  worldPoint: GtadbWorldPoint;
  groundElevationMeters?: number | null;
  estimatedMinutes: number;
  summary: string;
  recommendedGear: string;
  reward: string;
  tacticalTips: string[];
  objectives: MissionObjective[];
  youtubeQuery: string;
}

export type MissionProgressMap = Record<string, string[]>;

export type MissionStatusFilter = 'all' | 'active' | 'completed';

export interface EvaluatedMission {
  spec: StoryMissionSpec;
  completedObjectiveIds: string[];
  completedObjectivesCount: number;
  totalObjectivesCount: number;
  progressPercent: number;
  isCompleted: boolean;
  youtubeUrl: string;
  wikiUrl: string;
}

export interface MissionTrackerSummary {
  totalMissions: number;
  completedMissions: number;
  activeMissions: number;
  completedObjectives: number;
  totalObjectives: number;
  overallProgressPercent: number;
}

export interface MissionTrackerViewModel {
  allInChapter: EvaluatedMission[];
  filtered: EvaluatedMission[];
  activeList: EvaluatedMission[];
  completedList: EvaluatedMission[];
  summary: MissionTrackerSummary;
}

export const MISSION_TRACKER_STORAGE_KEY = 'gta-vi-planner-mission-tracker-v1';

export const GTA6_STORY_MISSIONS: StoryMissionSpec[] = [
  // Chapter 1 — Opening Strip & Leonida Keys
  {
    id: 'ch1-keys-parole-run',
    code: 'M-01',
    title: 'Low Tide Parole',
    chapter: 1,
    regionId: 'leonida-keys',
    regionLabel: 'Leonida Keys',
    county: 'Mariana County',
    district: 'Key Lento Causeway',
    worldPoint: { x: -2420, y: -5740 },
    estimatedMinutes: 14,
    summary:
      'Break out of the Keys motel surveillance loop, recover the impounded coupe along the causeway, and establish your starter coastal safehouse.',
    recommendedGear: 'Compact Pistol · Stock Muscle Coupe',
    reward: '$4,500 · Starter Keys Safehouse',
    tacticalTips: [
      'Stay in the slow coastal lane across the drawbridge to avoid triggering early highway patrol pursuit.',
      'Cut through the marina boatyard behind the bait shop to lose the tailing cruiser before reaching the motel.',
    ],
    objectives: [
      {
        id: 'ch1-m1-o1',
        label: 'Meet your contact beneath the Key Lento overpass',
        detail:
          'Approach on foot from the sandy pier shoulder so patrol units on the bridge deck do not spot your arrival.',
      },
      {
        id: 'ch1-m1-o2',
        label: 'Recover the impounded coupe from the marina yard',
        detail:
          'Slip through the chain-link dock gate on the south side and hotwire the vehicle before the guard rotation finishes.',
      },
      {
        id: 'ch1-m1-o3',
        label: 'Shake patrol heat and park at the Keys starter motel',
        detail:
          'Use the narrow palm alleys parallel to the main highway to break line-of-sight quickly.',
      },
    ],
    youtubeQuery: 'GTA 6 Chapter 1 Leonida Keys starter mission walkthrough',
  },
  {
    id: 'ch1-reef-salvage-drop',
    code: 'M-02',
    title: 'Shallow Water Salvage',
    chapter: 1,
    regionId: 'leonida-keys',
    regionLabel: 'Leonida Keys',
    county: 'Mariana County',
    district: 'Coral Shoal Channel',
    worldPoint: { x: -2880, y: -6160 },
    estimatedMinutes: 16,
    summary:
      'Intercept a grounded smuggling skiff on the turquoise reef shelf, dive for the waterproof ledger, and outrun rival speedboats back to dock.',
    recommendedGear: 'Diving Rebreather · Micro SMG · Jet Skiff',
    reward: '$8,200 · Marina Boat Mooring',
    tacticalTips: [
      'Circle the reef shelf counterclockwise to spot the sunken crate glow in shallow water before diving.',
      'Keep throttle feathered over sandbars so the rival skiffs ground themselves on the turn.',
    ],
    objectives: [
      {
        id: 'ch1-m2-o1',
        label: 'Launch the borrowed skiff from the Keys dry dock',
        detail:
          'Collect the rebreather kit from the tackle locker on the starboard pier before casting off.',
      },
      {
        id: 'ch1-m2-o2',
        label: 'Dive the coral shoal and cut loose the ledger crate',
        detail:
          'Watch the shallow-reef marker buoy; the waterproof lockbox rests beside the starboard hull rib.',
      },
      {
        id: 'ch1-m2-o3',
        label: 'Outrun rival interceptors back to the mangrove cove',
        detail:
          'Thread the narrow channel markers where larger pursuit hulls cannot maintain top speed.',
      },
    ],
    youtubeQuery: 'GTA 6 Leonida Keys salvage boat mission walkthrough',
  },
  {
    id: 'ch1-highway-pawn-score',
    code: 'M-03',
    title: 'Sunrise Strip Takedown',
    chapter: 1,
    regionId: 'leonida-keys',
    regionLabel: 'Leonida Keys',
    county: 'Mariana County',
    district: 'Southern Strip Plaza',
    worldPoint: { x: -2190, y: -5420 },
    estimatedMinutes: 18,
    summary:
      'Scout the strip-mall pawn front, coordinate a twin-entry vault grab, and swap getaway cars before crossing northbound into Kelly County.',
    recommendedGear: 'Suppressed Pistol · Lockpick Kit · Getaway Sedan',
    reward: '$14,000 · Unlocks Chapter 2 Port Gellhorn',
    tacticalTips: [
      'Park the getaway sedan facing east in the service alley before stepping inside so you can pull straight onto the highway.',
      'Disable the rear register camera first to add 25 extra seconds before county dispatch escalates.',
    ],
    objectives: [
      {
        id: 'ch1-m3-o1',
        label: 'Case the pawn shop exits and roof camera angles',
        detail:
          'Snap all three security points from across the parking strip without lingering inside the front glass.',
      },
      {
        id: 'ch1-m3-o2',
        label: 'Coordinate the dual-entry vault sweep',
        detail:
          'Control the front counter while your partner clears the rear safe deposit shelves.',
      },
      {
        id: 'ch1-m3-o3',
        label: 'Swap vehicles at the underpass and cross into Kelly County',
        detail:
          'Break visual contact under the concrete viaduct, transfer the duffel, and cruise calmly past the checkpoint.',
      },
    ],
    youtubeQuery: 'GTA 6 pawn shop robbery getaway mission walkthrough',
  },

  // Chapter 2 — Port Gellhorn
  {
    id: 'ch2-gellhorn-yard-heist',
    code: 'M-04',
    title: 'Container Yard Cutoff',
    chapter: 2,
    regionId: 'port-gellhorn',
    regionLabel: 'Port Gellhorn',
    county: 'Kelly County',
    district: 'Gellhorn Freight Terminal',
    worldPoint: { x: -6920, y: 3740 },
    estimatedMinutes: 22,
    summary:
      'Infiltrate the Port Gellhorn gantry cranes at dusk, isolate manifest container #408, and haul the custom tuner out through the rail spur.',
    recommendedGear: 'Carbine Rifle · Thermal Scope · Heavy Tow Rig',
    reward: '$24,500 · Port Gellhorn Garage',
    tacticalTips: [
      'Climb the west maintenance ladder to gain clear sightlines over the container lanes before dropping down.',
      'Ram the south rail gate rather than looping past the harbor customs checkpoint.',
    ],
    objectives: [
      {
        id: 'ch2-m4-o1',
        label: 'Locate manifest container #408 from the crane catwalk',
        detail:
          'Scan the stenciled roof IDs along row C while dock floodlights sweep east.',
      },
      {
        id: 'ch2-m4-o2',
        label: 'Cut the container seals and secure the import chassis',
        detail:
          'Clear the two dock patrol guards quietly to keep the harbor gate open.',
      },
      {
        id: 'ch2-m4-o3',
        label: 'Escape along the Kelly County rail spur',
        detail:
          'Stay tight to the gravel embankment to dodge interceptor roadblocks on the main boulevard.',
      },
    ],
    youtubeQuery: 'GTA 6 Port Gellhorn container yard mission walkthrough',
  },
  {
    id: 'ch2-motel-wiretap',
    code: 'M-05',
    title: 'Motel Static',
    chapter: 2,
    regionId: 'port-gellhorn',
    regionLabel: 'Port Gellhorn',
    county: 'Kelly County',
    district: 'Gellhorn Strip & Pawn Row',
    worldPoint: { x: -6640, y: 3980 },
    estimatedMinutes: 17,
    summary:
      'Track a dirty bail-bond fixer through Port Gellhorn backstreets, clone his burner phone over short-range Wi-Fi, and vanish before the ambush springs.',
    recommendedGear: 'Signal Cloner · Compact SMG · Street Bike',
    reward: '$18,000 · Police Scanner Feed',
    tacticalTips: [
      'Keep within 45 meters during the burner-phone clone bar without tailgating directly behind the target SUV.',
      'A nimble street bike lets you cut through the laundromat breezeway when the ambush vans block the avenue.',
    ],
    objectives: [
      {
        id: 'ch2-m5-o1',
        label: 'Tail the fixer SUV from the pawn plaza without raising suspicion',
        detail:
          'Hold a two-car gap and switch lanes whenever the fixer checks intersections.',
      },
      {
        id: 'ch2-m5-o2',
        label: 'Hold signal lock until the burner clone hits 100%',
        detail:
          'Stay adjacent through the strip mall loop while the decryptor finishes.',
      },
      {
        id: 'ch2-m5-o3',
        label: 'Break through the motel ambush and deliver the intel',
        detail:
          'Take the alley stairwell shortcut toward the canal road to drop pursuit quickly.',
      },
    ],
    youtubeQuery: 'GTA 6 Port Gellhorn motel chase mission walkthrough',
  },
  {
    id: 'ch2-gulf-convoy-intercept',
    code: 'M-06',
    title: 'Gulf Coast Blackout',
    chapter: 2,
    regionId: 'port-gellhorn',
    regionLabel: 'Port Gellhorn',
    county: 'Kelly County',
    district: 'Gulf Causeway Refinery',
    worldPoint: { x: -7180, y: 3560 },
    estimatedMinutes: 25,
    summary:
      'Knock out the Port Gellhorn transformer substation, ambush the armored payroll van on the coastal span, and make the run toward Vice City.',
    recommendedGear: 'Sticky Charges · Assault Rifle · Armored SUV',
    reward: '$42,000 · Unlocks Chapter 3 Vice City',
    tacticalTips: [
      'Place a single charge on the west transformer bank so the causeway streetlamps drop simultaneously.',
      'Pin the armored van near the middle turnout where helicopter spotlights have minimal clearance.',
    ],
    objectives: [
      {
        id: 'ch2-m6-o1',
        label: 'Plant charges on the harbor substation relays',
        detail:
          'Cut power to all three relay cabinets before moving onto the bridge approach.',
      },
      {
        id: 'ch2-m6-o2',
        label: 'Halt and breach the armored payroll transport',
        detail:
          'Disable the rear axle with focused fire, then blow the rear lock mechanism.',
      },
      {
        id: 'ch2-m6-o3',
        label: 'Deliver the payroll cases to the Vice-Dale border drop',
        detail:
          'Use the coastal frontage road to bypass the main interstate barricades.',
      },
    ],
    youtubeQuery: 'GTA 6 armored truck heist Port Gellhorn walkthrough',
  },

  // Chapter 3 — Vice City & Vice Beach
  {
    id: 'ch3-ocean-beach-penthouse',
    code: 'M-07',
    title: 'Neon Penthouse Drop',
    chapter: 3,
    regionId: 'vice-beach',
    regionLabel: 'Vice Beach',
    county: 'Vice-Dale County',
    district: 'Ocean Beach Art Deco Strip',
    worldPoint: { x: 1740, y: 920 },
    estimatedMinutes: 24,
    summary:
      'Crash an invitation-only rooftop party along Ocean Beach, lift the vault keycard from the club promoter, and parachute to the waiting speedboat.',
    recommendedGear: 'Suppressed SMG · Evening Attire · Parachute Rig',
    reward: '$58,000 · Ocean Beach Penthouse Access',
    tacticalTips: [
      'Blend into the poolside VIP lounge until the promoter steps into the service corridor for a phone call.',
      'Deploy your chute late over the marina breakwater to land directly beside the getaway boat.',
    ],
    objectives: [
      {
        id: 'ch3-m7-o1',
        label: 'Enter the Ocean Beach rooftop gala via the service lift',
        detail:
          'Grab a valet pass from the underground garage desk to skip the lobby metal detectors.',
      },
      {
        id: 'ch3-m7-o2',
        label: 'Lift the biometric keycard and empty the penthouse safe',
        detail:
          'Bypass the twin lasers in the study using the breaker switch behind the art alcove.',
      },
      {
        id: 'ch3-m7-o3',
        label: 'Base-jump from the terrace to the Vice Beach speedboat',
        detail:
          'Aim for the illuminated dock buoy south of the hotel pier.',
      },
    ],
    youtubeQuery: 'GTA 6 Vice Beach penthouse heist mission walkthrough',
  },
  {
    id: 'ch3-metro-rail-switch',
    code: 'M-08',
    title: 'Downtown Metro Express',
    chapter: 3,
    regionId: 'vice-city',
    regionLabel: 'Vice City',
    county: 'Vice-Dale County',
    district: 'Vice City Downtown Core',
    worldPoint: { x: -560, y: -70 },
    estimatedMinutes: 21,
    summary:
      'Hijack a downtown Vice Metro signal box, reroute the elevated courier car above traffic gridlock, and extract the bearer bonds mid-crossing.',
    recommendedGear: 'Signal Jammer · Compact Carbine · Sports Coupe',
    reward: '$49,000 · Downtown Safehouse Garage',
    tacticalTips: [
      'Trigger the junction override right as the elevated train clears 4th Avenue so pursuit cars get trapped below.',
      'Drop onto the flat parking structure roof rather than street level to keep full armor.',
    ],
    objectives: [
      {
        id: 'ch3-m8-o1',
        label: 'Override the elevated Vice Metro switchboard',
        detail:
          'Complete the three-node circuit match at the central station control kiosk.',
      },
      {
        id: 'ch3-m8-o2',
        label: 'Board the stalled courier car and crack the transit case',
        detail:
          'Use cover between seat bulkheads while security responders sweep from the front car.',
      },
      {
        id: 'ch3-m8-o3',
        label: 'Exfiltrate via the downtown parking spiral',
        detail:
          'Cut straight into the lower subway service tunnel to clear your wanted stars.',
      },
    ],
    youtubeQuery: 'GTA 6 Vice City Downtown metro train mission walkthrough',
  },
  {
    id: 'ch3-starfish-causeway-job',
    code: 'M-09',
    title: 'Causeway Vault Run',
    chapter: 3,
    regionId: 'vice-city',
    regionLabel: 'Vice City',
    county: 'Vice-Dale County',
    district: 'Vice Bay Causeway',
    worldPoint: { x: 420, y: 260 },
    estimatedMinutes: 28,
    summary:
      'Execute the marquee mid-campaign private-bank score across Vice Bay with split land and water extraction teams under heavy tactical response.',
    recommendedGear: 'Heavy Armor · Tactical Shotgun · Dual Getaway Fleet',
    reward: '$135,000 · Unlocks Chapter 4 Ambrosia & Grassrivers',
    tacticalTips: [
      'Assign your sharper driver to the causeway decoy truck so the main boat crew leaves cleanly under the west span.',
      'Hold your heavy shotgun strictly for the stairwell breach where shields advance in pairs.',
    ],
    objectives: [
      {
        id: 'ch3-m9-o1',
        label: 'Disable the bayfront bank silent-alarm uplink',
        detail:
          'Sever the roof fiber conduit before the vault team enters the marble foyer.',
      },
      {
        id: 'ch3-m9-o2',
        label: 'Drill the private deposit vault and load the bullion',
        detail:
          'Keep drill heat below the red zone to shave 30 seconds off the extraction timer.',
      },
      {
        id: 'ch3-m9-o3',
        label: 'Fight to the pier and split extraction across Vice Bay',
        detail:
          'Coordinate partner character switches to suppress bridge snipers while steering clear of patrol boats.',
      },
    ],
    youtubeQuery: 'GTA 6 Vice City bank heist Causeway Vault walkthrough',
  },

  // Chapter 4 — Ambrosia & Grassrivers
  {
    id: 'ch4-ambrosia-refinery-raid',
    code: 'M-10',
    title: 'Sugar Mill Reckoning',
    chapter: 4,
    regionId: 'ambrosia',
    regionLabel: 'Ambrosia',
    county: 'Kelly County',
    district: 'Ambrosia Industrial Basin',
    worldPoint: { x: -2810, y: 4020 },
    estimatedMinutes: 23,
    summary:
      'Dismantle the rival syndicate logistics hub inside the Ambrosia sugar refinery and seize the encrypted shipping manifests.',
    recommendedGear: 'Marksman Rifle · Incendiary Rounds · Off-Road Truck',
    reward: '$64,000 · Ambrosia Industrial Stash',
    tacticalTips: [
      'Clear the silo catwalk snipers first with a suppressed rifle before pushing into the main boiler floor.',
      'Shoot the overhead steam valves to create instant visual cover when advancing between conveyor bays.',
    ],
    objectives: [
      {
        id: 'ch4-m10-o1',
        label: 'Cut power to the Ambrosia refinery perimeter spotlights',
        detail:
          'Approach through the cane drainage ditch along the south fence line.',
      },
      {
        id: 'ch4-m10-o2',
        label: 'Clear the boiler floor and pull the shipping server drives',
        detail:
          'Grab all three hot-swap drives from the foreman control booth upstairs.',
      },
      {
        id: 'ch4-m10-o3',
        label: 'Escort the flatbed out through the Lake Leonida highway',
        detail:
          'Watch for biker roadblocks emerging from the dirt cane tracks.',
      },
    ],
    youtubeQuery: 'GTA 6 Ambrosia refinery mission walkthrough',
  },
  {
    id: 'ch4-grassrivers-airboat-hunt',
    code: 'M-11',
    title: 'Sawgrass Night Run',
    chapter: 4,
    regionId: 'grassrivers',
    regionLabel: 'Grassrivers',
    county: 'Mariana County',
    district: 'Pelican Valley',
    worldPoint: { x: -3980, y: -4180 },
    estimatedMinutes: 20,
    summary:
      'Pilot a high-thrust airboat through moonlit Grassrivers channels to locate a downed cartel cargo plane before federal search choppers arrive.',
    recommendedGear: 'Night-Vision Goggles · Pump Shotgun · Custom Airboat',
    reward: '$52,000 · Grassrivers Airboat Dock',
    tacticalTips: [
      'Kill your airboat floodlights whenever a searchlight cone sweeps across the cypress canopy.',
      'Use shallow mud flats to outmaneuver heavier hull patrol craft.',
    ],
    objectives: [
      {
        id: 'ch4-m11-o1',
        label: 'Follow the emergency transponder ping across the wetlands',
        detail:
          'Watch the audio-bar cadence; steady pulses point straight down the east cypress fork.',
      },
      {
        id: 'ch4-m11-o2',
        label: 'Recover the cargo manifest and flight recorder from the wreck',
        detail:
          'Defend the muddy wing section against two waves of rival scavengers.',
      },
      {
        id: 'ch4-m11-o3',
        label: 'Evade federal spotlights back to the stilt-house dock',
        detail:
          'Weave beneath the dense willow canopy where choppers lose thermal lock.',
      },
    ],
    youtubeQuery: 'GTA 6 Grassrivers airboat wetlands mission walkthrough',
  },
  {
    id: 'ch4-lake-leonida-convoy',
    code: 'M-12',
    title: 'Highway 27 Ambush',
    chapter: 4,
    regionId: 'ambrosia',
    regionLabel: 'Ambrosia',
    county: 'Leonard County',
    district: 'Lake Leonida Rim Road',
    worldPoint: { x: -2490, y: 4460 },
    estimatedMinutes: 24,
    summary:
      'Set a multi-stage roadblock along the Lake Leonida levee to liberate a captured ally before the transfer reaches northern county lockup.',
    recommendedGear: 'EMP Launcher · Heavy Rifle · Reinforced Pickup',
    reward: '$78,000 · Unlocks Chapter 5 Mount Kalaga',
    tacticalTips: [
      'Disable the lead escort cruiser with the EMP round before firing near the transport cab.',
      'Hold the levee ridge during the extraction wave for superior elevation and cover.',
    ],
    objectives: [
      {
        id: 'ch4-m12-o1',
        label: 'Position the decoy haulers at the Lake Leonida levee bend',
        detail:
          'Angle the trailer cleanly across both northbound lanes to force a full stop.',
      },
      {
        id: 'ch4-m12-o2',
        label: 'Neutralize escort units and free your ally from the transport',
        detail:
          'Blow the rear hinges cleanly and clear both flanks before moving.',
      },
      {
        id: 'ch4-m12-o3',
        label: 'Lose county pursuit on the northern dirt fire roads',
        detail:
          'Climb toward the pine foothills to break chopper sightlines.',
      },
    ],
    youtubeQuery: 'GTA 6 Lake Leonida convoy ambush mission walkthrough',
  },

  // Chapter 5 — Mount Kalaga & Endgame
  {
    id: 'ch5-kalaga-observatory-infil',
    code: 'M-13',
    title: 'Highlands Signal Zero',
    chapter: 5,
    regionId: 'mount-kalaga',
    regionLabel: 'Mount Kalaga',
    county: 'Lummox County',
    district: 'Kalaga Ridge Relay',
    worldPoint: { x: -3370, y: 6390 },
    estimatedMinutes: 26,
    summary:
      'Scale the Mount Kalaga logging trails under fog cover, hijack the private satellite relay, and wipe every trace of your crew from federal databases.',
    recommendedGear: 'Suppressed Sniper · Grappling Kit · Dirt Bike',
    reward: '$95,000 · Kalaga Ridge Safehouse',
    tacticalTips: [
      'Use the north cliff logging track to reach the dish array undetected from behind.',
      'Plant proximity mines at the server room doorway before starting the 90-second purge.',
    ],
    objectives: [
      {
        id: 'ch5-m13-o1',
        label: 'Ascend Mount Kalaga via the unguarded north timber trail',
        detail:
          'Keep engine RPM low near the ranger checkpoint to stay off acoustic sensors.',
      },
      {
        id: 'ch5-m13-o2',
        label: 'Upload the database wipe inside the ridge relay bunker',
        detail:
          'Hold the server corridor while tactical response helicopters drop reinforcements outside.',
      },
      {
        id: 'ch5-m13-o3',
        label: 'Descend the mountain switchbacks to the canyon extraction zone',
        detail:
          'Take the dirt jump shortcuts across hairpins to outpace pursuing SUVs.',
      },
    ],
    youtubeQuery: 'GTA 6 Mount Kalaga Highlands mission walkthrough',
  },
  {
    id: 'ch5-estate-showdown',
    code: 'M-14',
    title: 'Estate of Reckoning',
    chapter: 5,
    regionId: 'mount-kalaga',
    regionLabel: 'Mount Kalaga',
    county: 'Lummox County',
    district: 'Northern Valley Estates',
    worldPoint: { x: -3020, y: 5980 },
    estimatedMinutes: 29,
    summary:
      'Storm the syndicate kingpin compound nestled in the northern highlands, dismantle the private air wing, and claim the master ledger.',
    recommendedGear: 'Combat MG · Grenade Launcher · Armored Sports Car',
    reward: '$140,000 · Private Helipad Unlock',
    tacticalTips: [
      'Destroy the parked gunship on the estate lawn early so it cannot take off during phase two.',
      'Rotate between the stone courtyard pillars when armored enforcers push down the grand staircase.',
    ],
    objectives: [
      {
        id: 'ch5-m14-o1',
        label: 'Breach the estate perimeter gate and disable the gunship',
        detail:
          'Hit the tail rotor or fuel pods before the pilot spools up the turbines.',
      },
      {
        id: 'ch5-m14-o2',
        label: 'Fight through the main manor and secure the master ledger',
        detail:
          'Clear the balcony shooters before crossing the central atrium.',
      },
      {
        id: 'ch5-m14-o3',
        label: 'Eliminate the retreating convoy along the valley dam',
        detail:
          'Take the high dam service road to box in the target armored sedan.',
      },
    ],
    youtubeQuery: 'GTA 6 Chapter 5 Estate Showdown mission walkthrough',
  },
  {
    id: 'ch5-vice-finale-score',
    code: 'M-15',
    title: 'All In on Leonida',
    chapter: 5,
    regionId: 'vice-city',
    regionLabel: 'Vice City',
    county: 'Vice-Dale County',
    district: 'Shoreline & Vice Harbor',
    worldPoint: { x: -307, y: 451 },
    estimatedMinutes: 35,
    summary:
      'Pull off the ultimate coordinated Leonida finale uniting every unlocked district crew across Vice Harbor, downtown rooftops, and open-water extraction.',
    recommendedGear: 'Full Endgame Arsenal · Heavy Armor · Twin Extraction Crew',
    reward: '$500,000 · 100% Story Campaign Completion',
    tacticalTips: [
      'Stock full snacks and heavy armor vests before starting the harbor briefing.',
      'Switch seamlessly between leads during the rooftop defense and harbor run to keep shields topped up.',
    ],
    objectives: [
      {
        id: 'ch5-m15-o1',
        label: 'Synchronize the harbor blackout and downtown decoy convoy',
        detail:
          'Confirm both crews reach staging markers before signaling the breach.',
      },
      {
        id: 'ch5-m15-o2',
        label: 'Crack the federal reserve vault and hold the roof helipad',
        detail:
          'Focus fire on incoming tactical choppers before they rappel onto the upper deck.',
      },
      {
        id: 'ch5-m15-o3',
        label: 'Complete the sunset escape past the Leonida Keys channel',
        detail:
          'Weave between the outer reefs to clear the final coastal blockade.',
      },
    ],
    youtubeQuery: 'GTA 6 final mission ending walkthrough full guide',
  },
];

/**
 * Builds a clean, safe HTTPS YouTube walkthrough search link for a story mission.
 */
export function buildMissionYoutubeUrl(mission: StoryMissionSpec): string {
  const query = (
    mission.youtubeQuery ||
    `GTA 6 ${mission.title} Chapter ${mission.chapter} mission walkthrough`
  )
    .replace(/\s+/g, ' ')
    .trim();
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

/**
 * Mirrors the map's chapter filter semantics (all / upto / only) so the Mission Tracker
 * and Full Strategy Guide stay 100% synced with the map's active chapter filter.
 */
export function isMissionAllowedInChapter(
  mission: StoryMissionSpec,
  chapter: ChapterFilterValue,
  scope: ChapterFilterScope
): boolean {
  if (chapter === 'all') return true;
  return scope === 'only'
    ? mission.chapter === chapter
    : mission.chapter <= chapter;
}

/**
 * Evaluates a single mission's objective completion, rounded percentage, and status.
 */
export function evaluateMissionProgress(
  spec: StoryMissionSpec,
  completedObjectiveIds: ReadonlyArray<string> | undefined
): EvaluatedMission {
  const validObjectiveSet = new Set(spec.objectives.map((o) => o.id));
  const uniqueCompleted: string[] = [];
  if (completedObjectiveIds) {
    for (const id of completedObjectiveIds) {
      if (validObjectiveSet.has(id) && !uniqueCompleted.includes(id)) {
        uniqueCompleted.push(id);
      }
    }
  }

  const totalObjectivesCount = spec.objectives.length;
  const completedObjectivesCount = uniqueCompleted.length;
  const progressPercent =
    totalObjectivesCount === 0
      ? 0
      : Math.round((completedObjectivesCount / totalObjectivesCount) * 100);
  const isCompleted =
    totalObjectivesCount > 0 && completedObjectivesCount === totalObjectivesCount;

  return {
    spec,
    completedObjectiveIds: uniqueCompleted,
    completedObjectivesCount,
    totalObjectivesCount,
    progressPercent,
    isCompleted,
    youtubeUrl: buildMissionYoutubeUrl(spec),
    wikiUrl: buildWikigtaviMissionUrl(spec),
  };
}

/**
 * Computes the complete synced Mission Tracker & Strategy Guide view model:
 * filtered missions, active/completed partitions, and exact progress percentages.
 */
export function buildMissionTrackerState(
  missions: ReadonlyArray<StoryMissionSpec>,
  progressMap: MissionProgressMap,
  chapter: ChapterFilterValue,
  chapterScope: ChapterFilterScope,
  statusFilter: MissionStatusFilter = 'all',
  searchQuery = ''
): MissionTrackerViewModel {
  const q = searchQuery.trim().toLowerCase();

  const allInChapter: EvaluatedMission[] = missions
    .filter((m) => isMissionAllowedInChapter(m, chapter, chapterScope))
    .map((m) => evaluateMissionProgress(m, progressMap[m.id]));

  const activeList = allInChapter.filter((m) => !m.isCompleted);
  const completedList = allInChapter.filter((m) => m.isCompleted);

  let completedObjectives = 0;
  let totalObjectives = 0;
  for (const item of allInChapter) {
    completedObjectives += item.completedObjectivesCount;
    totalObjectives += item.totalObjectivesCount;
  }

  const overallProgressPercent =
    totalObjectives === 0
      ? 0
      : Math.round((completedObjectives / totalObjectives) * 100);

  const filtered = allInChapter.filter((item) => {
    if (statusFilter === 'active' && item.isCompleted) return false;
    if (statusFilter === 'completed' && !item.isCompleted) return false;
    if (!q) return true;
    const haystack = [
      item.spec.code,
      item.spec.title,
      item.spec.county,
      item.spec.district,
      item.spec.regionLabel,
      item.spec.summary,
      `chapter ${item.spec.chapter}`,
      `ch ${item.spec.chapter}`,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  return {
    allInChapter,
    filtered,
    activeList,
    completedList,
    summary: {
      totalMissions: allInChapter.length,
      completedMissions: completedList.length,
      activeMissions: activeList.length,
      completedObjectives,
      totalObjectives,
      overallProgressPercent,
    },
  };
}

/**
 * Reconciles mission metadata (live GTADB county, section verification, and 3D ground elevation)
 * against the active GTADB sections and terrain heightmap.
 */
export function reconcileStoryMissionsWithGtadb(
  missions: ReadonlyArray<StoryMissionSpec>,
  sections: GtadbSection[],
  elevationGrid: ElevationGrid | null
): StoryMissionSpec[] {
  return missions.map((mission) => {
    const sec = findSectionAtPoint(
      sections,
      mission.worldPoint.x,
      mission.worldPoint.y
    );
    const sampled = sampleElevationMeters(
      elevationGrid,
      mission.worldPoint.x,
      mission.worldPoint.y
    );
    const groundElevationMeters =
      sampled !== null && Number.isFinite(sampled)
        ? Number(sampled.toFixed(1))
        : mission.groundElevationMeters ?? null;

    const liveCounty = sec?.county?.trim() ? sec.county.trim() : mission.county;
    const liveDistrict =
      !mission.district && sec?.name?.trim() ? sec.name.trim() : mission.district;

    if (
      liveCounty === mission.county &&
      liveDistrict === mission.district &&
      groundElevationMeters === (mission.groundElevationMeters ?? null)
    ) {
      return mission;
    }

    return {
      ...mission,
      county: liveCounty,
      district: liveDistrict,
      groundElevationMeters,
    };
  });
}

/**
 * Pure immutable toggle for a single walkthrough objective inside a mission.
 */
export function toggleMissionObjective(
  progressMap: MissionProgressMap,
  mission: StoryMissionSpec,
  objectiveId: string
): MissionProgressMap {
  const validIds = new Set(mission.objectives.map((o) => o.id));
  if (!validIds.has(objectiveId)) return progressMap;

  const existing = (progressMap[mission.id] ?? []).filter((id) =>
    validIds.has(id)
  );
  const has = existing.includes(objectiveId);
  const nextIds = has
    ? existing.filter((id) => id !== objectiveId)
    : [...existing, objectiveId];

  return {
    ...progressMap,
    [mission.id]: nextIds,
  };
}

/**
 * Pure immutable toggle for marking an entire mission completed or resetting it to active.
 */
export function toggleMissionComplete(
  progressMap: MissionProgressMap,
  mission: StoryMissionSpec
): MissionProgressMap {
  const evaluated = evaluateMissionProgress(mission, progressMap[mission.id]);
  return {
    ...progressMap,
    [mission.id]: evaluated.isCompleted
      ? []
      : mission.objectives.map((o) => o.id),
  };
}

/**
 * Deterministic initial progress so both Active (including in-progress %) and Completed
 * sections are immediately populated and interactive on first launch.
 */
export function createDefaultMissionProgress(): MissionProgressMap {
  return {
    'ch1-keys-parole-run': ['ch1-m1-o1', 'ch1-m1-o2', 'ch1-m1-o3'],
    'ch1-reef-salvage-drop': ['ch1-m2-o1', 'ch1-m2-o2', 'ch1-m2-o3'],
    'ch1-highway-pawn-score': ['ch1-m3-o1', 'ch1-m3-o2'],
  };
}

export function loadMissionProgressFromStorage(): MissionProgressMap {
  if (typeof window === 'undefined') {
    return createDefaultMissionProgress();
  }
  try {
    const raw = window.localStorage.getItem(MISSION_TRACKER_STORAGE_KEY);
    if (!raw) return createDefaultMissionProgress();
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return createDefaultMissionProgress();
    }
    const sanitized: MissionProgressMap = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(val)) {
        sanitized[key] = val.filter((v): v is string => typeof v === 'string');
      }
    }
    return sanitized;
  } catch {
    return createDefaultMissionProgress();
  }
}

export function saveMissionProgressToStorage(
  progressMap: MissionProgressMap
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      MISSION_TRACKER_STORAGE_KEY,
      JSON.stringify(progressMap)
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}
