interface Props {
  title: string;
  items: string[];
  chosen?: number;
  onChoose: (number: number) => void;
}

export function Chips({ title, items, chosen, onChoose }: Props) {
  return (
    <div className="chips">
      <span>{title}</span>
      <ul aria-label={title}>
        {items.map((item, number) => (
          <li key={item}>
            <button type="button" aria-pressed={number === chosen} onClick={() => onChoose(number)}>
              {item}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
