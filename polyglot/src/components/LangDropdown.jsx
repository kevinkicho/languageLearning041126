import { LANG_NAMES } from '../utils/constants';
import PaloDropdown from './PaloDropdown';

export default function LangDropdown({ value, langs, onChange }) {
  const options = langs.map((l) => ({ value: l, label: LANG_NAMES[l] || l }));
  return <PaloDropdown value={value} options={options} onChange={onChange} />;
}
