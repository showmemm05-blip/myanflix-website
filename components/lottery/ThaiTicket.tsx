import type { ReactNode } from "react";
import Image from "next/image";
import type { ThaiLotteryDraw } from "@/services/api/lotteryService";
import styles from "./thai-lottery.module.css";

export function ThaiTicket({ draw, number, ticketId, children }: {
  draw: ThaiLotteryDraw;
  number: string;
  ticketId?: string;
  children?: ReactNode;
}) {
  return (
    <div className={styles.ticket}>
      <div aria-hidden>
        <Image src={draw.frameUrl || "/art/lottery/frame-thai.png"} alt="" fill unoptimized sizes="(max-width: 719px) 90vw, 540px" className="object-fill" />
        {draw.pictureUrl && (
          <div className={styles.picture}>
            <Image src={draw.pictureUrl} alt="" fill unoptimized sizes="190px" className="object-cover" />
          </div>
        )}
        <div className={`${styles.number} grid grid-cols-6 items-center text-center`}>
          {Array.from({ length: 6 }, (_, index) => <span key={index}>{number[index] ?? "–"}</span>)}
        </div>
        <time dateTime={draw.thaiDrawDate} className={styles.date}>
          {new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Asia/Yangon" }).format(new Date(draw.drawAt))}
        </time>
        <span className={styles.drawNo}>{draw.drawNo}</span>
        <span className={styles.price}>{draw.ticketPrice.toLocaleString("en-US")}</span>
        {ticketId && <span className={styles.ticketId}>{ticketId}</span>}
      </div>
      {children}
    </div>
  );
}
