export default function CafeList({ cafes, selectedId, onSelect }) {
  if (cafes.length === 0) return null

  const sorted = [...cafes].sort((a, b) => a.walkSeconds - b.walkSeconds)

  return (
    <div className="cafe-list">
      <h3>
        {cafes.length} cafe{cafes.length !== 1 ? 's' : ''} with outdoor seating
      </h3>
      <ul>
        {sorted.map((cafe) => (
          <li
            key={cafe.id}
            className={cafe.id === selectedId ? 'selected' : ''}
            onClick={() => onSelect(cafe.id)}
          >
            <div className="cafe-name">{cafe.name}</div>
            <div className="cafe-details">
              <span className="walk-time">{cafe.walkMinutes} min walk</span>
              <span className="distance">
                {cafe.distanceMeters < 1000
                  ? `${Math.round(cafe.distanceMeters)}m`
                  : `${(cafe.distanceMeters / 1000).toFixed(1)}km`}
              </span>
            </div>
            {cafe.cuisine && (
              <div className="cafe-cuisine">{cafe.cuisine}</div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
