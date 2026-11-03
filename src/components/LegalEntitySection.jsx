import GroupSection from './GroupSection.jsx';

export const LEGAL_ENTITY_SECTION = '/static-data/legal-entity';

// List-page frame for the Legal Entity category (tabs across the top).
export default function LegalEntitySection(props) {
  return <GroupSection group="legal-entity" {...props} />;
}
