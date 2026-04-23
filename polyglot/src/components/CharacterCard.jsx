import { useTTS } from '../hooks/useTTS';

export default function CharacterCard({ char }) {
  const { speak } = useTTS();
  return (
    <div
      className="ch-card"
      onClick={() => speak(char.s, 'zh')}
    >
      <div className="ch-char">{char.s}</div>
      <div className="ch-pin">{char.p}</div>
      <div className="ch-en">{char.e.split(',')[0].trim()}</div>
    </div>
  );
}
