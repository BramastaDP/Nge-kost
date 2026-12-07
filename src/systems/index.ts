import { automationSystem } from './automation';
import { billingSystem } from './billing';
import { branchesSystem } from './branches';
import { branchOpsSystem } from './branchOps';
import { ligaSystem } from './liga';
import { questsSystem } from './quests';
import { cityEventsSystem } from './cityEvents';
import { economySystem } from './economy';
import { eventsSystem } from './events';
import { facilitiesSystem } from './facilities';
import { constructionSystem } from './expansion';
import { financeSystem } from './finance';
import { householdSystem } from './household';
import { investSystem } from './invest';
import { loansSystem } from './loans';
import { marketingSystem } from './marketing';
import { prospectsSystem } from './prospects';
import { reputationSystem } from './reputation';
import { roomsSystem } from './rooms';
import { rulesSystem } from './rules';
import { progressSystem } from './progress';
import { storiesSystem } from './stories';
import { achievementsSystem } from './achievements';
import { careerSystem } from './career';
import { digestSystem } from './summary';
import { staffSystem } from './staff';
import { warungSystem } from './warung';
import { socialSystem } from './social';
import { suppliesSystem } from './supplies';
import { tenantsSystem } from './tenants';
import { wellbeingSystem } from './wellbeing';
import type { System } from './types';

/** Urutan eksekusi tetap supaya simulasi deterministik. */
export const SYSTEMS: System[] = [
  roomsSystem,
  facilitiesSystem,
  constructionSystem,
  householdSystem,
  tenantsSystem,
  rulesSystem,
  socialSystem,
  suppliesSystem,
  wellbeingSystem,
  billingSystem,
  eventsSystem,
  marketingSystem,
  prospectsSystem,
  reputationSystem,
  economySystem,
  investSystem,
  branchesSystem,
  branchOpsSystem,
  cityEventsSystem,
  loansSystem,
  warungSystem,
  automationSystem,
  financeSystem,
  staffSystem,
  progressSystem,
  ligaSystem,
  questsSystem,
  storiesSystem,
  achievementsSystem,
  careerSystem,
  digestSystem,
];
