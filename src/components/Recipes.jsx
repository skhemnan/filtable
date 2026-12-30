import { useState } from 'react'
import { useConverter } from '../context/ConverterContext'
import { shareLink } from '../lib/recipes'

// Saved recipes live in this browser's local storage, without keys.
const Recipes = () => {
  const { recipes, runRecipe, deleteRecipe, status } = useConverter()
  const [copied, setCopied] = useState('')
  if (!recipes.length) return null

  const copyLink = async recipe => {
    try {
      await navigator.clipboard.writeText(shareLink(recipe, window.location.origin + window.location.pathname))
      setCopied(recipe.id)
      setTimeout(() => setCopied(''), 3000)
    } catch {
      setCopied('')
    }
  }

  return (
    <div className="recipes">
      <h4>Saved recipes</h4>
      <ul>
        {recipes.map(recipe => (
          <li key={recipe.id} className="recipe">
            <div>
              <strong>{recipe.name}</strong>
              <span className="hint">
                {' '}
                {new URL(recipe.url).hostname}, {recipe.columns.length} {recipe.columns.length === 1 ? 'column' : 'columns'}
                {recipe.auth.type !== 'none' ? ', needs a key' : ''}
              </span>
            </div>
            <div className="recipe-actions">
              <button className="link-btn" disabled={status.loading} onClick={() => runRecipe(recipe)}>Run</button>
              <button className="link-btn" onClick={() => copyLink(recipe)}>{copied === recipe.id ? 'Link copied' : 'Share link'}</button>
              <button className="link-btn danger" onClick={() => deleteRecipe(recipe.id)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default Recipes
