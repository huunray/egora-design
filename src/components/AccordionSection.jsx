import AccordionCard from './AccordionCard.jsx';
import { FieldGrid } from './DetailSection.jsx';

/**
 * A DetailSection that opens and closes: same props as DetailSection (title, fields, children, columns) plus the
 * AccordionCard header (icon, tone, meta, actions, defaultOpen). The fields use the view pages' faint-box grid.
 */
export default function AccordionSection({ title, fields, children, columns = 4, icon, tone, meta, actions, defaultOpen = false, fixed = false }) {
  return (
    <AccordionCard icon={icon} tone={tone} title={title} meta={meta} actions={actions} defaultOpen={defaultOpen} fixed={fixed}>
      <div className="acc-section">
        {fields && <FieldGrid fields={fields} columns={columns} />}
        {children && <div className="acc-section__extra">{children}</div>}
      </div>
    </AccordionCard>
  );
}
