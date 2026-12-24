import { useState } from 'react'
import { Button, TextInput } from '@mantine/core'
import { Link, useNavigate } from 'react-router-dom'
import { savePendingTopic } from '../../lib/pendingTopic'
import type { Cover } from '../../types/cover'
import BookCover from '../books/BookCover'
import classes from './LandingPage.module.css'

const BOOKS: { title: string; cover: Cover }[] = [
  { title: 'Dynamic Programming', cover: { art: 'grid', color: 'yellow' } },
  { title: 'Fetching with JavaScript', cover: { art: 'loop', color: 'green' } },
  { title: 'How Vaccines Work', cover: { art: 'virus', color: 'red' } },
]

export default function LandingPage() {
  const [topic, setTopic] = useState('')
  const navigate = useNavigate()

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (topic.trim()) savePendingTopic(topic.trim())
    navigate('/sign-up')
  }

  return (
    <div className={classes.page}>
      <div className={classes.books} aria-hidden="true">
        {BOOKS.map(({ title, cover }) => (
          <BookCover key={title} title={title} cover={cover} />
        ))}
      </div>
      <form onSubmit={handleSubmit} className={classes.form}>
        <h1>What do you want to learn?</h1>
        <label htmlFor="topic" className="soft">
          Name anything. We'll write the book on it, exercises and all.
        </label>
        <div className={classes.ask}>
          <TextInput
            id="topic"
            size="lg"
            placeholder="How vaccines work"
            maxLength={200}
            value={topic}
            onChange={(e) => setTopic(e.currentTarget.value)}
          />
          <Button type="submit" size="lg">
            Make my course
          </Button>
        </div>
        <p className="soft">
          You get a free one every day. <Link to="/sign-in">Sign in</Link>, or{' '}
          <Link to="/explore">read someone else's</Link>.
        </p>
      </form>
    </div>
  )
}
