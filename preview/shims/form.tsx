import { go } from "./navigation";
export default function Form({ action, ...rest }: any) {
  return <form {...rest} onSubmit={(e) => {
    e.preventDefault();
    go("?" + new URLSearchParams([...new FormData(e.currentTarget)] as [string, string][]));
  }} />;
}
