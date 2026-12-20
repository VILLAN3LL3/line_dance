import React from "react";

import { AppIcon } from "./AppIcon";
interface TagProps {
  value: string;
  trailingContent?: React.ReactNode;
  className?: string;
  removeButtonClassName?: string;
  title?: string;
  isRemovable?: boolean;
  disabled?: boolean;
  onRemove?: () => void;
}

export const Tag: React.FC<TagProps> = ({
  value,
  trailingContent,
  className = "tag",
  removeButtonClassName = "btn-remove",
  title,
  isRemovable = false,
  disabled = false,
  onRemove,
}) => (
  <span className={className} title={title}>
    {value}
    {trailingContent && <> {trailingContent}</>}
    {isRemovable && onRemove && (
      <button
        type="button"
        onClick={onRemove}
        className={removeButtonClassName}
        disabled={disabled}
        aria-label={`Remove ${value}`}
      >
        <AppIcon name="close" />
      </button>
    )}
  </span>
);
