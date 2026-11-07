import { useHashExercise } from "@/app/useHashExercise"
import { getExercise } from "@/exercises/registry"

export function App() {
  const { exerciseId, setExerciseId } = useHashExercise()
  const exercise = getExercise(exerciseId)
  const Exercise = exercise.Component

  return (
    <Exercise activeId={exerciseId} onSelectExercise={setExerciseId} />
  )
}

export default App
