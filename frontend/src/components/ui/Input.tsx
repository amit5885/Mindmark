interface InputProps {
  placeholder: string;
  ref?: React.Ref<HTMLInputElement>;
}
export function Input({ placeholder, ref }: InputProps) {
  return (
    <div>
      <input
        ref={ref}
        placeholder={placeholder}
        type="text"
        className="px-4 py-2 m-2 border border-gray-300 focus:outline-purple-400  rounded"
      />
    </div>
  );
}
