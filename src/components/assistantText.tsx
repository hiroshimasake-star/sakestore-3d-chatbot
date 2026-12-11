import type { ReactNode } from "react";
import styles from "@/styles/navichanBadge.module.css";

export const AssistantText = ({ message, heading }: { message: string; heading?: ReactNode }) => {
  return (
    <div className="w-full overflow-hidden rounded-8 bg-white text-center">
      <div className={styles.replyHeading}>
        {heading ?? <span className="font-Montserrat font-bold tracking-wider">CHARACTER</span>}
      </div>
      <div className={`${styles.replyBody} px-24 py-16 text-secondary typography-16 font-M_PLUS_2 font-bold`}>
        {message.replace(/\[([a-zA-Z]*?)\]/g, "")}
      </div>
    </div>
  );
};
