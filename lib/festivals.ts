import { addDays, parseHarptosDate } from "./harptos";
import { forecast } from "./weather";

// Public customs from the Harptos calendar. Adventure hooks stay in the DM panel.
export const festivalCustoms: Record<string,{pl:string;en:string}> = {
  "Midwinter": {
    pl:"W połowie zimy możni odnawiają sojusze przy uczcie. Na północy zwykli ludzie liczą, czy zapasów wystarczy do wiosny.",
    en:"Rulers renew alliances over a winter feast. In the North, families take stock of what must last until spring.",
  },
  "Greengrass": {
    pl:"Na powitanie wiosny ludzie przypinają kwiaty do ubrań i składają je w ofierze bogom. Na ten dzień odkłada się spory.",
    en:"People welcome spring with a truce. They wear flowers and offer them to the gods.",
  },
  "Midsummer": {
    pl:"Czas uczt, zalotów i zaręczyn. Burzę w tę noc uważa się za zły omen.",
    en:"Summer feasts bring courtship and betrothals. A storm that night is a bad omen.",
  },
  "Shieldmeet": {
    pl:"Raz na cztery lata mieszkańcy mogą otwarcie przemówić przed władcami. Odnawia się umowy i urządza turnieje.",
    en:"Every fourth year, people address their rulers in open council. Pacts are renewed and tournaments held.",
  },
  "Highharvestide": {
    pl:"Po żniwach sąsiedzi dzielą się plonami i dziękują za zbiory. Wkrótce potem ruszają ostatnie karawany przed zimą.",
    en:"Neighbours share a harvest feast and give thanks. The last caravans soon leave before winter closes the roads.",
  },
  "The Feast of the Moon": {
    pl:"Rodziny wspominają zmarłych. Starsi opowiadają o przodkach, przekazując dalej historie, z których słynie okolica.",
    en:"Families honour the dead. Elders tell stories of their ancestors and pass on local legends.",
  },
};

export function morningCalendar(date:string, previousDate=addDays(date,-1)) {
  const {periodName}=parseHarptosDate(date);
  const custom=festivalCustoms[periodName];
  const season=forecast(date);
  return {
    festival: custom ? {name:periodName, ...custom} : null,
    newSeason: forecast(previousDate).change<=date ? season : null,
  };
}
