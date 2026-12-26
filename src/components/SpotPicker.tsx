import { BODY_SPOTS, bodySpot } from '../data'
import type { BodySpotId } from '../types'

interface Props {
  requested: BodySpotId
  selected: BodySpotId
  onSelect: (id: BodySpotId) => void
}

export function SpotPicker({ requested, selected, onSelect }: Props) {
  const asked = bodySpot(requested)
  return (
    <div className="spot-picker" data-testid="spot-picker">
      <div className="spot-pills">
        {BODY_SPOTS.map((spot) => {
          const on = selected === spot.id
          const askedHere = requested === spot.id
          return (
            <button
              key={spot.id}
              type="button"
              className={`spot-pill ${on ? 'on' : ''} ${askedHere ? 'asked' : ''}`}
              data-testid={`spot-${spot.id}`}
              aria-pressed={on}
              onClick={() => onSelect(spot.id)}
            >
              {spot.short}
              {askedHere ? <span className="spot-asked">ASKED</span> : null}
            </button>
          )
        })}
      </div>
      <div className="spot-note" data-testid="spot-note">
        {selected === requested
          ? `Client asked for ${asked.label}`
          : `Trying ${bodySpot(selected).label} · asked for ${asked.label}`}
      </div>
    </div>
  )
}
