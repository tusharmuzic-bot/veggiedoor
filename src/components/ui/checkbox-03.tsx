'use client'

import { useId, useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'

type CheckboxCopy = {
  label: string
}

const checkboxCopy: CheckboxCopy = {
  label: 'Subscribe to product updates',
}

const Checkbox3 = () => {
  const id = useId()
  const [isChecked, setIsChecked] = useState(false)

  return (
    <div className="flex items-start gap-3">
      <Checkbox
        id={id}
        checked={isChecked}
        onCheckedChange={(checked) => setIsChecked(checked === true)}
        className='mt-0.5 border-dashed border-input data-[state=checked]:border-sky-600 data-[state=checked]:bg-sky-600 dark:border-input dark:data-[state=checked]:border-sky-500 dark:data-[state=checked]:bg-sky-500'
      />
      <div className="grid gap-1.5 leading-none">
        <Label
          htmlFor={id}
          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
        >
          {checkboxCopy.label}
        </Label>
      </div>
    </div>
  )
}

export default Checkbox3
