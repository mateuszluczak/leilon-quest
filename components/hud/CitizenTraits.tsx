import { useTranslation } from "@/lib/i18n";
import {
  Anvil, Cog, BookOpen, Brain, ChefHat, Clover, Coins, Compass, Feather, Fish, Flame,
  GraduationCap, HandCoins, Heart, Hourglass, Leaf, LockKeyhole, Moon, Mountain,
  Pickaxe, Puzzle, Shield, Snail, Sun, Trophy, Users, Utensils, Wallet, Wheat,
  Anchor, Bandage, HeartPulse, Wind, Zap, type LucideIcon,
} from "lucide-react";
import type { CitizenWithDetails } from "@/lib/types";
import type { Race } from "@/lib/names";
import { ancestry, DISCOVERY_DAYS, RACIAL, TRAITS, type TraitId } from "@/lib/traits";

const racialIcons: Record<Race, LucideIcon> = {
  human: Compass, gnome: Cog, dwarf: Anvil, elf: Leaf, "half-elf": Feather,
  halfling: Clover, lizardfolk: Fish, tiefling: Flame,
};
const traitIcons: Record<TraitId, LucideIcon> = {
  stubborn: Anchor, clumsy: Bandage, sickly: HeartPulse,
  hardworking: Pickaxe, lazy: Moon, perfectionist: Puzzle, team_player: Users,
  lone_wolf: Mountain, family: Heart, inspiring: Sun, troublemaker: Zap,
  greedy: Coins, frugal: Wallet, mercenary: Shield, mentor: GraduationCap,
  quick_learner: BookOpen, slow_learner: Snail, competitive: Trophy,
  good_memory: Brain, forgetful: Hourglass, light_eater: Wind, glutton: Utensils,
  gourmand: Wheat, survivalist: Compass, cook: ChefHat, provider: HandCoins,
};

export default function CitizenTraits({ citizen }: { citizen: CitizenWithDetails }) {
  const tr = useTranslation();
  const race = ancestry(citizen);
  const known = [
    { ...RACIAL[race], Icon: racialIcons[race] },
    ...citizen.traits.filter(t => t.revealed).map(t => ({ ...TRAITS[t.id], Icon: traitIcons[t.id] })),
  ];
  const hidden = citizen.unknownTraits ?? [];
  const count = known.length + hidden.length;
  return <section className="citizen-profile-section citizen-traits">
    <h3>{count === 1 ? tr("Racial trait") : tr("Traits")}</h3>
    <ul data-count={count}>
      {known.map(({ name, effect, Icon }, index) => <li key={name}>
        <span className="trait-emblem"><Icon size={18} aria-hidden /></span>
        <div>
          <h4>{tr(name)}{index === 0 && count > 1 && <small>{tr("Racial")}</small>}</h4>
          <p>{tr(effect)}</p>
        </div>
      </li>)}
      {hidden.map(({ slot, days }) => {
        const goal = DISCOVERY_DAYS[slot];
        return <li key={slot} className="trait-unknown">
          <span className="trait-emblem"><LockKeyhole size={16} aria-hidden /></span>
          <div>
            <h4>{tr("Undiscovered")}</h4>
            <div className="trait-discovery">
              <div className="citizen-profile-progress" role="progressbar" aria-label={tr.format("Trait {0} discovery", slot + 1)}
                aria-valuenow={days} aria-valuemin={0} aria-valuemax={goal}>
                <span style={{ width: `${100 * days / goal}%` }} />
              </div>
              <span>{days} / {goal} {tr("work days")}</span>
            </div>
          </div>
        </li>;
      })}
    </ul>
  </section>;
}
