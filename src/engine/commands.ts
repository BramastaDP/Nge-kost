import { compareDate } from './calendar';
import { makeCtx } from './game';
import { chooseEvent } from './events/runtime';
import { fail, OK, type CommandResult } from './helpers';
import type { GameState } from './types';
import { collectInvoice, deferInvoice, reliefInvoice, negotiateInvoice, type NegotiationApproach } from '../systems/billing';
import { startCampaign, stopCampaign } from '../systems/marketing';
import { cleanRoom, repairRoom, setRent } from '../systems/rooms';
import { bulkUpgrade, careAll } from '../systems/bulk';
import { setRule, warnTenant } from '../systems/rules';
import { acquireLandmark, addFloor, addRoom, unlockDistrict } from '../systems/expansion';
import { claimCityMoment, donateDana } from '../systems/cityMoments';
import { claimChallenge, claimSeriesStep, themeBonusXp } from '../systems/quests';
import { redeemDiamond, type DiamondShopItemId, type RedeemDiamondOptions } from '../systems/diamonds';
import { buildCommon, buyUpgrade, upgradeCommon } from '../systems/facilities';
import { openBranch, setBranchManager, upgradeBranch } from '../systems/branches';
import { acceptBranchProspect, cleanBranchRoom, doBranchActivity, evictBranchTenant, rejectBranchProspect, setBranchRoomRent } from '../systems/branchOps';
import { buildOnLot, buyLot, lotById, restockAllBusinesses, restockBusiness, sellLot, upgradeLotBuilding } from '../systems/invest';
import { restockEverything, setAutomation } from '../systems/automation';
import { addJournal } from '../systems/journal';
import { repayLoan, takeLoan } from '../systems/loans';
import { applyDecorPreset, buyDecor, renameKost, saveDecorPreset, setFacade, setRoomTheme, setSign, upgradeBuilding } from '../systems/decor';
import { addXp, bump, claimMission, claimMonthlyMission, claimSeasonalMission, claimWeeklyMission, claimDailyMission } from '../systems/progress';
import { buildWarung, restockWarung, upgradeWarung } from '../systems/warung';
import { COMMAND_XP } from '../data/progress';
import { getLiveEvent } from '../online/liveEvent';
import { sweepInbox, type Ctx } from './helpers';
import { clearFinished } from '../systems/inbox';
import { applyGrant, type GrantPayload } from '../systems/grant';
import { runBizPromo } from '../systems/competition';
import { holdGathering } from '../systems/social';
import { callTukang, fireStaff, hireStaff, payThr, raiseWage, trainStaff } from '../systems/staff';
import { refillSupply } from '../systems/supplies';
import { acceptProspect, evictTenant, moveTenant, raiseRent, rejectProspect, screenProspect } from '../systems/tenants';
import type { AutomationKey, BuildingKind, CityId, LandmarkProjectId, LoanKind, RuleId, SupplyKind } from './types';

export type Command =
  | { type: 'accept_prospect'; id: string; roomId?: string }
  | { type: 'set_registration'; closed: boolean }
  | { type: 'reject_prospect'; id: string }
  | { type: 'screen_prospect'; id: string }
  | { type: 'start_campaign'; channel: string }
  | { type: 'stop_campaign'; id: string }
  | { type: 'set_rule'; rule: RuleId; option: string }
  | { type: 'warn_tenant'; tenantId: string }
  | { type: 'raise_rent'; tenantId: string; pct: number }
  | { type: 'host_gathering'; id: string }
  | { type: 'claim_mission'; id: string }
  | { type: 'build_warung' }
  | { type: 'upgrade_warung' }
  | { type: 'buy_decor'; id: string }
  | { type: 'set_facade'; color: string }
  | { type: 'upgrade_building' }
  | { type: 'set_room_theme'; roomId: string; theme: string }
  | { type: 'set_sign'; style: string }
  | { type: 'rename_kost'; name: string }
  | { type: 'take_loan'; kind: LoanKind; amount: number; months: number }
  | { type: 'repay_loan'; id: string; amount: number }
  | { type: 'buy_lot'; lotId: string }
  | { type: 'sell_lot'; lotId: string }
  | { type: 'build_on_lot'; lotId: string; kind: BuildingKind }
  | { type: 'upgrade_lot'; lotId: string }
  | { type: 'biz_promo'; lotId: string }
  | { type: 'open_branch'; cityId: CityId }
  | { type: 'upgrade_branch'; cityId: CityId }
  | { type: 'branch_manager'; cityId: CityId; hire: boolean }
  | { type: 'branch_accept'; cityId: CityId; prospectId: string; roomId: string }
  | { type: 'branch_reject'; cityId: CityId; prospectId: string }
  | { type: 'branch_rent'; cityId: CityId; roomId: string; rent: number }
  | { type: 'branch_clean'; cityId: CityId; roomId: string }
  | { type: 'branch_evict'; cityId: CityId; roomId: string }
  | { type: 'branch_activity'; cityId: CityId; activity: string }
  | { type: 'buy_upgrade'; roomId: string; upgrade: string }
  | { type: 'build_common'; id: string }
  | { type: 'hire_staff'; candidateId: string }
  | { type: 'fire_staff'; staffId: string }
  | { type: 'raise_wage'; staffId: string }
  | { type: 'move_tenant'; tenantId: string; roomId: string }
  | { type: 'collect'; invoiceId: string }
  | { type: 'collect_all' }
  | { type: 'defer'; invoiceId: string; days: number }
  | { type: 'relief'; invoiceId: string; pct: number }
  | { type: 'negotiate_rent'; invoiceId: string; approach: NegotiationApproach }
  | { type: 'evict'; tenantId: string }
  | { type: 'set_rent'; roomId: string; rent: number }
  | { type: 'set_auto_rent'; on: boolean }
  | { type: 'clean_room'; roomId: string }
  | { type: 'choose_event'; pendingId: string; choice: number }
  | { type: 'repair_room'; roomId: string }
  | { type: 'care_all' }
  | ({ type: 'grant' } & GrantPayload)
  | { type: 'bulk_upgrade'; upgrades: string[] }
  | { type: 'upgrade_common'; id: string }
  | { type: 'read_message'; id: string }
  | { type: 'read_all' }
  | { type: 'clear_done_messages' }
  | { type: 'add_room'; floor: number; bathroom: 'luar' | 'dalam' }
  | { type: 'add_floor' }
  | { type: 'unlock_district' }
  | { type: 'acquire_landmark'; id: LandmarkProjectId }
  | { type: 'refill_supply'; kind: SupplyKind | 'all' }
  | { type: 'restock_warung' }
  | { type: 'restock_business'; lotId: string }
  | { type: 'restock_all_businesses' }
  | { type: 'restock_everything' }
  | { type: 'set_automation'; key: AutomationKey | 'all'; on: boolean }
  | { type: 'claim_monthly_mission' }
  | { type: 'claim_weekly_mission' }
  | { type: 'claim_daily_mission'; id: string }
  | { type: 'claim_series' }
  | { type: 'claim_challenge'; id: string }
  | { type: 'claim_seasonal_mission' }
  | { type: 'train_staff'; staffId: string }
  | { type: 'call_tukang' }
  | { type: 'pay_thr' }
  | { type: 'claim_city_moment'; cityId?: CityId; choice?: number }
  | { type: 'donate_dana'; tier: number }
  | { type: 'save_decor_preset'; slot: number; name?: string }
  | { type: 'apply_decor_preset'; slot: number }
  | ({ type: 'redeem_diamond'; itemId: DiamondShopItemId } & RedeemDiamondOptions);

/** Penghitung tindakan yang dipakai misi. */
const STAT_OF: Partial<Record<Command['type'], string>> = {
  start_campaign: 'campaigns', screen_prospect: 'screens', host_gathering: 'gatherings', buy_upgrade: 'upgrades',
  build_common: 'upgrades', hire_staff: 'hires', take_loan: 'loansTaken', accept_prospect: 'moveIns',
  set_rule: 'rulesChanged', set_rent: 'rentSet', clean_room: 'roomManaged', repair_room: 'roomManaged', care_all: 'roomManaged', bulk_upgrade: 'upgrades', upgrade_common: 'upgrades',
  collect: 'collects', collect_all: 'collects', branch_accept: 'pondokAccepts', branch_activity: 'pondokActs', branch_clean: 'pondokClean',
  refill_supply: 'suppliesRefilled', add_room: 'expansions', add_floor: 'expansions',
};

/** Terapkan aksi pemain ke state. Tindakan yang berhasil menambah XP dan penghitung misi. */
export function applyCommand(state: GameState, cmd: Command): CommandResult {
  const ctx = makeCtx(state);
  const r = run(state, ctx, cmd);
  sweepInbox(state);
  if (r.ok) {
    const key = STAT_OF[cmd.type];
    if (key) bump(state, key);
    const themeXp = themeBonusXp(state, cmd.type);
    if (themeXp > 0) addXp(state, ctx, themeXp);
    const baseXp = COMMAND_XP[cmd.type];
    if (baseXp) {
      const ev = getLiveEvent();
      addXp(state, ctx, ev.active && ev.xpMult > 1 ? Math.round(baseXp * ev.xpMult) : baseXp);
    }
    if (cmd.type === 'buy_lot') {
      addJournal(state, { kind: 'keuangan', textKey: 'journal.buy_lot', params: { lot: lotById(cmd.lotId)?.name ?? cmd.lotId } });
    } else if (cmd.type === 'build_on_lot') {
      addJournal(state, { kind: 'bangunan', textKey: 'journal.build_on_lot', params: { kind: `building.${cmd.kind}`, lot: lotById(cmd.lotId)?.name ?? cmd.lotId } });
    } else if (cmd.type === 'build_warung') {
      addJournal(state, { kind: 'bangunan', textKey: 'journal.build_warung', params: {} });
    } else if (cmd.type === 'upgrade_warung') {
      addJournal(state, { kind: 'bangunan', textKey: 'journal.upgrade_warung', params: { level: state.warung.level } });
    }
  }
  return r;
}

function run(state: GameState, ctx: Ctx, cmd: Command): CommandResult {
  switch (cmd.type) {
    case 'accept_prospect': return acceptProspect(state, ctx, cmd.id, cmd.roomId);
    case 'set_registration': state.registrationClosed = cmd.closed; return OK;
    case 'reject_prospect': return rejectProspect(state, cmd.id);
    case 'screen_prospect': return screenProspect(state, ctx, cmd.id);
    case 'start_campaign': return startCampaign(state, cmd.channel);
    case 'stop_campaign': return stopCampaign(state, cmd.id);
    case 'set_rule': return setRule(state, cmd.rule, cmd.option);
    case 'warn_tenant': return warnTenant(state, ctx, cmd.tenantId);
    case 'raise_rent': return raiseRent(state, ctx, cmd.tenantId, cmd.pct);
    case 'host_gathering': return holdGathering(state, ctx, cmd.id);
    case 'claim_mission': return claimMission(state, ctx, cmd.id);
    case 'build_warung': return buildWarung(state);
    case 'upgrade_warung': return upgradeWarung(state);
    case 'buy_decor': return buyDecor(state, cmd.id);
    case 'set_facade': return setFacade(state, cmd.color);
    case 'upgrade_building': return upgradeBuilding(state);
    case 'set_room_theme': return setRoomTheme(state, cmd.roomId, cmd.theme);
    case 'set_sign': return setSign(state, cmd.style);
    case 'rename_kost': return renameKost(state, cmd.name);
    case 'take_loan': return takeLoan(state, cmd.kind, cmd.amount, cmd.months);
    case 'repay_loan': return repayLoan(state, cmd.id, cmd.amount);
    case 'buy_lot': return buyLot(state, cmd.lotId);
    case 'sell_lot': return sellLot(state, cmd.lotId);
    case 'open_branch': return openBranch(state, cmd.cityId);
    case 'upgrade_branch': return upgradeBranch(state, cmd.cityId);
    case 'branch_manager': return setBranchManager(state, cmd.cityId, cmd.hire);
    case 'branch_accept': return acceptBranchProspect(state, cmd.cityId, cmd.prospectId, cmd.roomId);
    case 'branch_reject': return rejectBranchProspect(state, cmd.cityId, cmd.prospectId);
    case 'branch_rent': return setBranchRoomRent(state, cmd.cityId, cmd.roomId, cmd.rent);
    case 'branch_clean': return cleanBranchRoom(state, cmd.cityId, cmd.roomId);
    case 'branch_evict': return evictBranchTenant(state, cmd.cityId, cmd.roomId);
    case 'branch_activity': return doBranchActivity(state, cmd.cityId, cmd.activity);
    case 'build_on_lot': return buildOnLot(state, cmd.lotId, cmd.kind);
    case 'upgrade_lot': return upgradeLotBuilding(state, cmd.lotId);
    case 'biz_promo': return runBizPromo(state, cmd.lotId);
    case 'buy_upgrade': return buyUpgrade(state, cmd.roomId, cmd.upgrade);
    case 'build_common': return buildCommon(state, cmd.id);
    case 'hire_staff': return hireStaff(state, cmd.candidateId);
    case 'fire_staff': return fireStaff(state, cmd.staffId);
    case 'raise_wage': return raiseWage(state, cmd.staffId);
    case 'move_tenant': return moveTenant(state, cmd.tenantId, cmd.roomId);
    case 'collect': return collectInvoice(state, ctx, cmd.invoiceId);
    case 'collect_all': {
      for (const inv of state.invoices.filter((i) => i.status === 'open' && compareDate(i.due, state.clock.date) <= 0)) {
        collectInvoice(state, ctx, inv.id);
      }
      return OK;
    }
    case 'defer': return deferInvoice(state, ctx, cmd.invoiceId, cmd.days);
    case 'relief': return reliefInvoice(state, ctx, cmd.invoiceId, cmd.pct);
    case 'negotiate_rent': return negotiateInvoice(state, ctx, cmd.invoiceId, cmd.approach);
    case 'evict': return evictTenant(state, ctx, cmd.tenantId);
    case 'set_rent': return setRent(state, cmd.roomId, cmd.rent);
    case 'set_auto_rent': state.autoRent = cmd.on; return OK;
    case 'clean_room': return cleanRoom(state, cmd.roomId);
    case 'choose_event': return chooseEvent(state, ctx, cmd.pendingId, cmd.choice);
    case 'repair_room': return repairRoom(state, cmd.roomId);
    case 'care_all': return careAll(state);
    case 'bulk_upgrade': return bulkUpgrade(state, cmd.upgrades);
    case 'upgrade_common': return upgradeCommon(state, cmd.id);
    case 'grant': return applyGrant(state, cmd);
    case 'read_message': {
      const m = state.inbox.find((x) => x.id === cmd.id);
      if (!m) return fail('err.no_message');
      m.read = true;
      return OK;
    }
    case 'read_all':
      for (const m of state.inbox) m.read = true;
      return OK;
    case 'clear_done_messages':
      return clearFinished(state) > 0 ? OK : fail('err.no_change');
    case 'add_room': return addRoom(state, cmd.floor, cmd.bathroom);
    case 'add_floor': return addFloor(state);
    case 'unlock_district': return unlockDistrict(state, ctx);
    case 'acquire_landmark': return acquireLandmark(state, ctx, cmd.id);
    case 'refill_supply': return refillSupply(state, cmd.kind);
    case 'restock_warung': return restockWarung(state);
    case 'restock_business': return restockBusiness(state, cmd.lotId);
    case 'restock_all_businesses': return restockAllBusinesses(state);
    case 'restock_everything': return restockEverything(state);
    case 'set_automation': return setAutomation(state, cmd.key, cmd.on);
    case 'claim_monthly_mission': return claimMonthlyMission(state, ctx);
    case 'claim_weekly_mission': return claimWeeklyMission(state, ctx);
    case 'claim_daily_mission': return claimDailyMission(state, ctx, cmd.id);
    case 'claim_series': return claimSeriesStep(state, ctx);
    case 'claim_challenge': return claimChallenge(state, ctx, cmd.id);
    case 'claim_seasonal_mission': return claimSeasonalMission(state, ctx);
    case 'train_staff': return trainStaff(state, cmd.staffId);
    case 'call_tukang': return callTukang(state, ctx);
    case 'pay_thr': return payThr(state);
    case 'donate_dana': return donateDana(state, cmd.tier);
    case 'claim_city_moment': return claimCityMoment(state, ctx, cmd.cityId, cmd.choice);
    case 'save_decor_preset': return saveDecorPreset(state, cmd.slot, cmd.name);
    case 'apply_decor_preset': return applyDecorPreset(state, cmd.slot);
    case 'redeem_diamond': return redeemDiamond(state, ctx, cmd.itemId, cmd);
  }
}
