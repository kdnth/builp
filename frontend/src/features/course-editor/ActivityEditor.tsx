import {
  Button,
  Group,
  Radio,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { PlusIcon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import type { Categorize } from '../../types/categorize'
import type { Estimate } from '../../types/estimate'
import type { FillBlank } from '../../types/fillBlank'
import type { InteractiveActivity } from '../../types/interactiveActivity'
import type { Matching } from '../../types/matching'
import type { MultipleChoice } from '../../types/multipleChoice'
import type { Ordering } from '../../types/ordering'
import type {
  Scenario,
  ScenarioChoice,
  ScenarioScene,
} from '../../types/scenario'
import type { SpotMistake } from '../../types/spotMistake'
import { NumberField, RowActions } from './fields'
import {
  indexAfterRemoval,
  moveItem,
  newId,
  newScene,
  removeAt,
  replaceAt,
} from './model'

interface EditorProps<T> {
  value: T
  onChange: (next: T) => void
}

function AddButton({
  onClick,
  children,
}: {
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Button
      variant="light"
      size="xs"
      leftSection={<PlusIcon size={14} />}
      onClick={onClick}
      style={{ alignSelf: 'flex-start' }}
    >
      {children}
    </Button>
  )
}

function MultipleChoiceEditor({
  value,
  onChange,
}: EditorProps<MultipleChoice>) {
  const { options, correctIndex, optionExplanations } = value

  function removeOption(index: number) {
    onChange({
      ...value,
      options: removeAt(options, index),
      optionExplanations:
        optionExplanations && removeAt(optionExplanations, index),
      // Keep pointing at the same option. If it is the one being removed,
      // the author has to choose again.
      correctIndex: indexAfterRemoval(correctIndex, index),
    })
  }

  return (
    <Stack gap="sm">
      <Textarea
        label="Question"
        autosize
        value={value.question}
        onChange={(e) =>
          onChange({ ...value, question: e.currentTarget.value })
        }
      />
      <Textarea
        label="Passage"
        description="Optional. A case, quote, or table shown above the question."
        autosize
        value={value.passage ?? ''}
        onChange={(e) =>
          onChange({ ...value, passage: e.currentTarget.value || null })
        }
      />
      <Radio.Group
        label="Options"
        description="Select the correct one."
        value={String(correctIndex)}
        onChange={(next) => onChange({ ...value, correctIndex: Number(next) })}
      >
        <Stack gap="xs" mt="xs">
          {options.map((option, index) => (
            <Stack key={index} gap={4}>
              <Group gap="xs" wrap="nowrap">
                <Radio
                  value={String(index)}
                  aria-label={`Option ${index + 1} is correct`}
                />
                <Textarea
                  aria-label={`Option ${index + 1}`}
                  autosize
                  value={option}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      options: replaceAt(options, index, e.currentTarget.value),
                    })
                  }
                  style={{ flex: 1 }}
                />
                <RowActions
                  name={`option ${index + 1}`}
                  index={index}
                  count={options.length}
                  onRemove={
                    options.length > 2 ? () => removeOption(index) : undefined
                  }
                />
              </Group>
              {optionExplanations && (
                <Textarea
                  aria-label={`Why option ${index + 1} is right or wrong`}
                  placeholder="Why this option is right or wrong"
                  size="xs"
                  autosize
                  ml={30}
                  value={optionExplanations[index] ?? ''}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      optionExplanations: options.map((_, i) =>
                        i === index
                          ? e.currentTarget.value
                          : (optionExplanations[i] ?? ''),
                      ),
                    })
                  }
                />
              )}
            </Stack>
          ))}
        </Stack>
      </Radio.Group>
      <AddButton
        onClick={() => onChange({ ...value, options: [...options, ''] })}
      >
        Add option
      </AddButton>
    </Stack>
  )
}

function MatchingEditor({ value, onChange }: EditorProps<Matching>) {
  const { pairs } = value
  return (
    <Stack gap="sm">
      {pairs.map((pair, index) => (
        <Group key={pair.id} gap="xs" align="flex-end">
          <TextInput
            label={`Term ${index + 1}`}
            value={pair.term}
            onChange={(e) =>
              onChange({
                ...value,
                pairs: replaceAt(pairs, index, {
                  ...pair,
                  term: e.currentTarget.value,
                }),
              })
            }
            style={{ flex: '1 1 140px' }}
          />
          <Textarea
            label="Definition"
            autosize
            value={pair.definition}
            onChange={(e) =>
              onChange({
                ...value,
                pairs: replaceAt(pairs, index, {
                  ...pair,
                  definition: e.currentTarget.value,
                }),
              })
            }
            style={{ flex: '2 1 200px' }}
          />
          <RowActions
            name={`pair ${index + 1}`}
            index={index}
            count={pairs.length}
            onRemove={
              pairs.length > 1
                ? () => onChange({ ...value, pairs: removeAt(pairs, index) })
                : undefined
            }
          />
        </Group>
      ))}
      <AddButton
        onClick={() =>
          onChange({
            ...value,
            pairs: [...pairs, { id: newId(), term: '', definition: '' }],
          })
        }
      >
        Add pair
      </AddButton>
    </Stack>
  )
}

function OrderingEditor({ value, onChange }: EditorProps<Ordering>) {
  const { items } = value
  return (
    <Stack gap="sm">
      <TextInput
        label="What decides the order"
        placeholder="e.g. chronological"
        value={value.basis}
        onChange={(e) => onChange({ ...value, basis: e.currentTarget.value })}
      />
      <Text size="sm" fw={500}>
        Items, in the correct order
      </Text>
      {items.map((item, index) => (
        <Group key={index} gap="xs" wrap="nowrap">
          <Textarea
            aria-label={`Item ${index + 1}`}
            autosize
            value={item}
            onChange={(e) =>
              onChange({
                ...value,
                items: replaceAt(items, index, e.currentTarget.value),
              })
            }
            style={{ flex: 1 }}
          />
          <RowActions
            name={`item ${index + 1}`}
            index={index}
            count={items.length}
            onMove={(by) =>
              onChange({ ...value, items: moveItem(items, index, by) })
            }
            onRemove={
              items.length > 3
                ? () => onChange({ ...value, items: removeAt(items, index) })
                : undefined
            }
          />
        </Group>
      ))}
      {items.length < 8 && (
        <AddButton
          onClick={() => onChange({ ...value, items: [...items, ''] })}
        >
          Add item
        </AddButton>
      )}
    </Stack>
  )
}

function CategorizeEditor({ value, onChange }: EditorProps<Categorize>) {
  const { categories, items } = value

  function renameCategory(index: number, name: string) {
    onChange({
      ...value,
      categories: replaceAt(categories, index, name),
      items: items.map((item) =>
        item.category === categories[index]
          ? { ...item, category: name }
          : item,
      ),
    })
  }

  function removeCategory(index: number) {
    const left = removeAt(categories, index)
    onChange({
      ...value,
      categories: left,
      items: items.map((item) =>
        item.category === categories[index]
          ? { ...item, category: left[0] }
          : item,
      ),
    })
  }

  // A Select needs distinct values, and two groups can share a name while
  // one of them is being typed.
  const choices = [...new Set(categories)].filter(Boolean)

  return (
    <Stack gap="sm">
      <Text size="sm" fw={500}>
        Groups
      </Text>
      {categories.map((category, index) => (
        <Group key={index} gap="xs" wrap="nowrap">
          <TextInput
            aria-label={`Group ${index + 1}`}
            value={category}
            error={
              categories.indexOf(category) !== index
                ? 'Give each group its own name'
                : undefined
            }
            onChange={(e) => renameCategory(index, e.currentTarget.value)}
            style={{ flex: 1 }}
          />
          <RowActions
            name={`group ${index + 1}`}
            index={index}
            count={categories.length}
            onRemove={
              categories.length > 2 ? () => removeCategory(index) : undefined
            }
          />
        </Group>
      ))}
      {categories.length < 4 && (
        <AddButton
          onClick={() =>
            onChange({
              ...value,
              categories: [...categories, `Group ${categories.length + 1}`],
            })
          }
        >
          Add group
        </AddButton>
      )}
      <Text size="sm" fw={500}>
        Items
      </Text>
      {items.map((item, index) => (
        <Group key={item.id} gap="xs">
          <TextInput
            aria-label={`Item ${index + 1}`}
            value={item.text}
            onChange={(e) =>
              onChange({
                ...value,
                items: replaceAt(items, index, {
                  ...item,
                  text: e.currentTarget.value,
                }),
              })
            }
            style={{ flex: '2 1 200px' }}
          />
          <Select
            aria-label={`Group of item ${index + 1}`}
            data={choices}
            value={item.category}
            allowDeselect={false}
            onChange={(next) =>
              next &&
              onChange({
                ...value,
                items: replaceAt(items, index, { ...item, category: next }),
              })
            }
            style={{ flex: '1 1 130px' }}
          />
          <RowActions
            name={`item ${index + 1}`}
            index={index}
            count={items.length}
            onRemove={
              items.length > 3
                ? () => onChange({ ...value, items: removeAt(items, index) })
                : undefined
            }
          />
        </Group>
      ))}
      {items.length < 8 && (
        <AddButton
          onClick={() =>
            onChange({
              ...value,
              items: [
                ...items,
                { id: newId(), text: '', category: categories[0] },
              ],
            })
          }
        >
          Add item
        </AddButton>
      )}
    </Stack>
  )
}

function FillBlankEditor({ value, onChange }: EditorProps<FillBlank>) {
  const blanks = [...value.blanks].sort((a, b) => a.position - b.position)

  function setText(text: string) {
    const count = text.split('{{blank}}').length - 1
    onChange({
      ...value,
      text,
      blanks: Array.from({ length: count }, (_, position) => ({
        accepted: blanks[position]?.accepted ?? [''],
        position,
      })),
    })
  }

  return (
    <Stack gap="sm">
      <Textarea
        label="Text"
        description="Write {{blank}} where the learner types an answer."
        autosize
        value={value.text}
        onChange={(e) => setText(e.currentTarget.value)}
      />
      {blanks.map((blank, index) => (
        <Textarea
          key={index}
          label={`Accepted answers for blank ${index + 1}`}
          description="One on each line."
          autosize
          value={blank.accepted.join('\n')}
          onChange={(e) =>
            onChange({
              ...value,
              blanks: replaceAt(blanks, index, {
                ...blank,
                accepted: e.currentTarget.value.split('\n'),
              }),
            })
          }
        />
      ))}
    </Stack>
  )
}

function ScenarioEditor({ value, onChange }: EditorProps<Scenario>) {
  const { scenes } = value

  function setScene(index: number, changes: Partial<ScenarioScene>) {
    onChange({
      ...value,
      scenes: replaceAt(scenes, index, { ...scenes[index], ...changes }),
    })
  }

  return (
    <Stack gap="md">
      <Textarea
        label="How it starts"
        placeholder="You are walking your dog when..."
        autosize
        value={value.setup}
        onChange={(e) => onChange({ ...value, setup: e.currentTarget.value })}
      />
      {scenes.map((scene, sceneIndex) => {
        const part = `Part ${sceneIndex + 1}`
        const { choices, correctIndex } = scene
        const setChoice = (index: number, changes: Partial<ScenarioChoice>) =>
          setScene(sceneIndex, {
            choices: replaceAt(choices, index, {
              ...choices[index],
              ...changes,
            }),
          })
        return (
          <Stack key={scene.id} gap="xs">
            <Group justify="space-between" wrap="nowrap">
              <Text size="sm" fw={700}>
                {part}
              </Text>
              <RowActions
                name={part.toLowerCase()}
                index={sceneIndex}
                count={scenes.length}
                onMove={(by) =>
                  onChange({
                    ...value,
                    scenes: moveItem(scenes, sceneIndex, by),
                  })
                }
                onRemove={
                  scenes.length > 1
                    ? () =>
                        onChange({
                          ...value,
                          scenes: removeAt(scenes, sceneIndex),
                        })
                    : undefined
                }
              />
            </Group>
            <Textarea
              aria-label={`${part}: what is happening`}
              placeholder="What is happening"
              autosize
              value={scene.text}
              onChange={(e) =>
                setScene(sceneIndex, { text: e.currentTarget.value })
              }
            />
            <Radio.Group
              label="Choices"
              description="Select the best one. Learners see them shuffled."
              value={String(correctIndex)}
              onChange={(next) =>
                setScene(sceneIndex, { correctIndex: Number(next) })
              }
            >
              <Stack gap="sm" mt="xs">
                {choices.map((choice, index) => {
                  const name = `${part}, choice ${index + 1}`
                  return (
                    <Group key={index} gap="xs" wrap="nowrap">
                      <Radio
                        value={String(index)}
                        aria-label={`${name} is the best one`}
                      />
                      <Stack gap={4} style={{ flex: 1 }}>
                        <TextInput
                          aria-label={name}
                          placeholder="What they could do"
                          value={choice.text}
                          onChange={(e) =>
                            setChoice(index, { text: e.currentTarget.value })
                          }
                        />
                        <Textarea
                          aria-label={`${name}: what happens`}
                          placeholder="What happens then"
                          autosize
                          value={choice.outcome}
                          onChange={(e) =>
                            setChoice(index, { outcome: e.currentTarget.value })
                          }
                        />
                      </Stack>
                      <RowActions
                        name={name.toLowerCase()}
                        index={index}
                        count={choices.length}
                        onRemove={
                          choices.length > 2
                            ? () =>
                                setScene(sceneIndex, {
                                  choices: removeAt(choices, index),
                                  correctIndex: indexAfterRemoval(
                                    correctIndex,
                                    index,
                                  ),
                                })
                            : undefined
                        }
                      />
                    </Group>
                  )
                })}
              </Stack>
            </Radio.Group>
            {choices.length < 4 && (
              <AddButton
                onClick={() =>
                  setScene(sceneIndex, {
                    choices: [...choices, { text: '', outcome: '' }],
                  })
                }
              >
                Add choice
              </AddButton>
            )}
          </Stack>
        )
      })}
      {scenes.length < 5 && (
        <AddButton
          onClick={() =>
            onChange({ ...value, scenes: [...scenes, newScene()] })
          }
        >
          Add part
        </AddButton>
      )}
    </Stack>
  )
}

function SpotMistakeEditor({ value, onChange }: EditorProps<SpotMistake>) {
  const { segments, mistakeIndex } = value
  return (
    <Stack gap="sm">
      <Radio.Group
        label="Sentences"
        description="Select the wrong one."
        value={String(mistakeIndex)}
        onChange={(next) => onChange({ ...value, mistakeIndex: Number(next) })}
      >
        <Stack gap="xs" mt="xs">
          {segments.map((segment, index) => (
            <Group key={index} gap="xs" wrap="nowrap">
              <Radio
                value={String(index)}
                aria-label={`Sentence ${index + 1} is wrong`}
              />
              <Textarea
                aria-label={`Sentence ${index + 1}`}
                autosize
                value={segment}
                onChange={(e) =>
                  onChange({
                    ...value,
                    segments: replaceAt(segments, index, e.currentTarget.value),
                  })
                }
                style={{ flex: 1 }}
              />
              <RowActions
                name={`sentence ${index + 1}`}
                index={index}
                count={segments.length}
                onRemove={
                  segments.length > 3
                    ? () =>
                        onChange({
                          ...value,
                          segments: removeAt(segments, index),
                          mistakeIndex: indexAfterRemoval(mistakeIndex, index),
                        })
                    : undefined
                }
              />
            </Group>
          ))}
        </Stack>
      </Radio.Group>
      {segments.length < 8 && (
        <AddButton
          onClick={() => onChange({ ...value, segments: [...segments, ''] })}
        >
          Add sentence
        </AddButton>
      )}
      <Textarea
        label="The wrong sentence, put right"
        autosize
        value={value.correction}
        onChange={(e) =>
          onChange({ ...value, correction: e.currentTarget.value })
        }
      />
    </Stack>
  )
}

function EstimateEditor({ value, onChange }: EditorProps<Estimate>) {
  return (
    <Stack gap="sm">
      <Textarea
        label="Question"
        autosize
        value={value.question}
        onChange={(e) =>
          onChange({ ...value, question: e.currentTarget.value })
        }
      />
      <Group gap="xs" align="flex-end">
        <NumberField
          label="Answer"
          value={value.answer}
          onChange={(answer) => onChange({ ...value, answer })}
        />
        <NumberField
          label="Close enough within"
          value={value.tolerance}
          min={0}
          onChange={(tolerance) => onChange({ ...value, tolerance })}
        />
        <TextInput
          label="Unit"
          placeholder="Optional"
          value={value.unit ?? ''}
          onChange={(e) =>
            onChange({ ...value, unit: e.currentTarget.value || null })
          }
          style={{ flex: '1 1 120px' }}
        />
      </Group>
      <Group gap="xs" align="flex-end">
        <NumberField
          label="Slider starts at"
          value={value.min}
          onChange={(min) => onChange({ ...value, min })}
        />
        <NumberField
          label="Slider ends at"
          value={value.max}
          onChange={(max) => onChange({ ...value, max })}
        />
        <NumberField
          label="Slider step"
          value={value.step}
          min={0}
          onChange={(step) => onChange({ ...value, step })}
        />
      </Group>
    </Stack>
  )
}

function ActivityFields({ value, onChange }: EditorProps<InteractiveActivity>) {
  switch (value.type) {
    case 'multipleChoice':
      return <MultipleChoiceEditor value={value} onChange={onChange} />
    case 'matching':
      return <MatchingEditor value={value} onChange={onChange} />
    case 'ordering':
      return <OrderingEditor value={value} onChange={onChange} />
    case 'categorize':
      return <CategorizeEditor value={value} onChange={onChange} />
    case 'fillBlank':
      return <FillBlankEditor value={value} onChange={onChange} />
    case 'scenario':
      return <ScenarioEditor value={value} onChange={onChange} />
    case 'spotMistake':
      return <SpotMistakeEditor value={value} onChange={onChange} />
    case 'estimate':
      return <EstimateEditor value={value} onChange={onChange} />
    case 'numeric':
      return (
        <Stack gap="sm">
          <Textarea
            label="Question"
            autosize
            value={value.question}
            onChange={(e) =>
              onChange({ ...value, question: e.currentTarget.value })
            }
          />
          <Group gap="xs" align="flex-end">
            <NumberField
              label="Answer"
              value={value.answer}
              onChange={(answer) => onChange({ ...value, answer })}
            />
            <NumberField
              label="Allowed difference"
              value={value.tolerance}
              min={0}
              onChange={(tolerance) => onChange({ ...value, tolerance })}
            />
            <TextInput
              label="Unit"
              placeholder="Optional"
              value={value.unit ?? ''}
              onChange={(e) =>
                onChange({ ...value, unit: e.currentTarget.value || null })
              }
              style={{ flex: '1 1 120px' }}
            />
          </Group>
        </Stack>
      )
  }
}

export default function ActivityEditor({
  value,
  onChange,
}: EditorProps<InteractiveActivity>) {
  return (
    <Stack gap="sm">
      <TextInput
        label="Instructions"
        placeholder="Optional"
        value={value.description ?? ''}
        onChange={(e) =>
          onChange({ ...value, description: e.currentTarget.value || null })
        }
      />
      <ActivityFields value={value} onChange={onChange} />
      <Textarea
        label="Explanation"
        description="Shown after the learner answers."
        autosize
        value={value.explanation ?? ''}
        onChange={(e) =>
          onChange({ ...value, explanation: e.currentTarget.value || null })
        }
      />
    </Stack>
  )
}
