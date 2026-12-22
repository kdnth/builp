import { ActionIcon, Group, NumberInput } from '@mantine/core'
import { ArrowDownIcon, ArrowUpIcon, TrashIcon } from '@phosphor-icons/react'
import { useState } from 'react'

interface RowActionsProps {
  name: string
  index: number
  count: number
  onMove?: (by: -1 | 1) => void
  onRemove?: () => void
}

/** Move and delete buttons. `onRemove` left out means it can't be removed. */
export function RowActions({
  name,
  index,
  count,
  onMove,
  onRemove,
}: RowActionsProps) {
  return (
    <Group gap={4} wrap="nowrap">
      {onMove && (
        <>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            disabled={index === 0}
            aria-label={`Move ${name} up`}
            onClick={() => onMove(-1)}
          >
            <ArrowUpIcon size={16} />
          </ActionIcon>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            disabled={index === count - 1}
            aria-label={`Move ${name} down`}
            onClick={() => onMove(1)}
          >
            <ArrowDownIcon size={16} />
          </ActionIcon>
        </>
      )}
      <ActionIcon
        variant="subtle"
        color="red"
        size="lg"
        disabled={!onRemove}
        aria-label={`Delete ${name}`}
        onClick={onRemove}
      >
        <TrashIcon size={16} />
      </ActionIcon>
    </Group>
  )
}

interface NumberFieldProps {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
}

/** Keeps the typed text ("1." on the way to "1.5") and reports a number, or
 * NaN while there is none. NaN does not pass validation. */
export function NumberField({ label, value, onChange, min }: NumberFieldProps) {
  const [text, setText] = useState<string | number>(
    Number.isFinite(value) ? value : '',
  )
  return (
    <NumberInput
      label={label}
      value={text}
      min={min}
      onChange={(next) => {
        setText(next)
        onChange(next === '' ? NaN : Number(next))
      }}
      style={{ flex: '1 1 120px' }}
    />
  )
}
