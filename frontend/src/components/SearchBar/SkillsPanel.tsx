import { Card } from "../../ui/Card";

interface SkillsPanelProps {
  skills: string[];
  selected: string[];
  onToggle: (skill: string) => void;
}

export function SkillsPanel({ skills, selected, onToggle }: SkillsPanelProps) {
  return (
    <Card variant="popover" className="absolute top-full right-0 mt-2 w-56 p-2">
      <ul className="max-h-72 overflow-y-auto">
        {skills.map((skill) => (
          <li key={skill}>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-wtm-charcoal hover:bg-neutral-100">
              <input
                type="checkbox"
                checked={selected.includes(skill)}
                onChange={() => onToggle(skill)}
                className="size-4 accent-wtm-blue"
              />
              <span>{skill}</span>
            </label>
          </li>
        ))}
      </ul>
    </Card>
  );
}
