export type EventPool = "all" | "positive" | "negative";
export function eventPool(key:string) {
  return ["goats","strike","theft","brawl"].includes(key) ? "negative" : "positive";
}
export const consequences:Record<string,{pl:string;en:string}> = {
  catch:{pl:"Rybacy dostarczają do spiżarni 12 dodatkowych racji żywności.",en:"The fishers deliver 12 extra food to the stores."},
  goats:{pl:"Leczenie stada kosztuje 6 złota. Farma działa dalej.",en:"Treating the herd costs 6 gold. The farm keeps working."},
  merchant:{pl:"Opłata za stoisko zasila skarbiec kwotą 10 złota.",en:"The stall fee adds 10 gold to the treasury."},
  strike:{pl:"Dwoje losowych pracowników opuszcza jedną zmianę. Ich stanowiska pozostają zarezerwowane. Po rozliczeniu dnia wracają do pracy.",en:"Two random workers miss one shift. Their posts stay reserved and they return after the day is settled."},
  theft:{pl:"Z magazynu znika 5 materiałów budowlanych.",en:"The city loses 5 building materials."},
  find:{pl:"Sprzedaż znaleziska przynosi 15 złota. Brosza nie trafia do ekwipunku.",en:"The brooch is sold immediately for 15 gold. It does not enter the inventory."},
  sale:{pl:"Miasto oddaje 10 żywności i otrzymuje 5 złota.",en:"Trade 10 food for 5 gold."},
  brawl:{pl:"Dwoje budowniczych opuszcza jedną zmianę. Ich miejsca w gildii pozostają zajęte. Wracają następnego dnia bez leczenia.",en:"Two builders miss one shift. Their guild slots stay reserved. They return the next day without treatment."},
  driftwood:{pl:"Do magazynu trafiają 3 materiały budowlane.",en:"Add 3 building materials to storage."},
  feast:{pl:"Morale miasta wzrasta o 3 punkty.",en:"City morale rises by 3 points."},
  wedding:{pl:"Dwie osoby zostają małżeństwem. Każda zachowuje nazwisko i stanowisko.",en:"Both residents become spouses and keep their surnames and jobs."},
  birth:{pl:"Do miasta dołącza dziecko. W profilu pojawią się oboje rodzice. Dziecko potrzebuje mieszkania i żywności.",en:"A newborn joins the city with both parents linked. The child needs housing and food."},
};

export const unavailable:Record<string,{pl:string;en:string}> = {
  birth:{pl:"Narodziny dziecka — potrzebne jest małżeństwo kobiety i mężczyzny. Oboje muszą być pełnoletni, widoczni i obecni w mieście, a matka przed wiekiem senioralnym.",en:"A child is born — requires a married woman and man, both adults, visible and present in town. The mother must be below elder age."},
  wedding:{pl:"Ślub w Leilon — potrzeba dwóch wolnych, niespokrewnionych dorosłych osób obecnych w mieście.",en:"A wedding in Leilon — requires two unrelated, unmarried adults present in town."},
  catch:{pl:"Obfite połowy — obsadź przystań rybacką.",en:"Bumper catch — staff the fishery."},
  goats:{pl:"Choroba kóz — wymaga czynnej farmy i 6 złota.",en:"Sick goats — requires an open farm and 6 gold."},
  merchant:{pl:"Bogaty kupiec — wymaga otwartego rynku.",en:"Wealthy merchant — requires an open market."},
  strike:{pl:"Strajk — wymaga ujemnego morale i co najmniej dwóch pracowników.",en:"Strike — requires negative morale and at least two workers."},
  theft:{pl:"Kradzież — potrzeba 5 materiałów w magazynie.",en:"Theft — requires 5 materials in stock."},
  find:{pl:"Znalezisko — wymaga trwającej budowy.",en:"Discovery — requires construction in progress."},
  sale:{pl:"Sprzedaż żywności — potrzeba 10 racji ponad dzienne zużycie.",en:"Food sale — requires 10 rations beyond daily consumption."},
  brawl:{pl:"Bójka — potrzeba dwóch pracujących budowniczych.",en:"Brawl — requires two working builders."},
  feast:{pl:"Uczta — wymaga mieszkańców i bazowego morale najwyżej 97.",en:"Feast — requires residents and base morale of 97 or less."},
};
