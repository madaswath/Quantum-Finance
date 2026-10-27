import React from 'react'
import { TaxonomyGroup } from '../utils/taxonomy'

interface GroupedSelectOptionsProps {
  groups: TaxonomyGroup[]
  className?: string
}

/** Renders <optgroup> blocks so subcategories are grouped under clear headings. */
export const GroupedSelectOptions: React.FC<GroupedSelectOptionsProps> = ({ groups, className }) => (
  <>
    {groups.map((group) => (
      <optgroup key={group.label} label={group.label} className={className}>
        {group.items.map((item) => (
          <option key={item} value={item} className={className}>
            {item}
          </option>
        ))}
      </optgroup>
    ))}
  </>
)
