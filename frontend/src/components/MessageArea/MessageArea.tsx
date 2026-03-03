"use client";

import { selectOnYourData } from "@/features/messageSlice";
import { useAppSelector } from "@/hooks/useRTK";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import MessageItem from "../MessageItem/MessageItem";

const MessageArea = () => {
    const pathname = usePathname();
    const messages = useAppSelector(selectOnYourData);
    const data = messages.onYourData;
    const scrollBottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        scrollBottomRef?.current?.scrollIntoView({behavior: "smooth"});
    }, [data])
    return (
        <div className="w-full overflow-auto pt-10">
            {
                data.map((d, index) => (
                    <MessageItem
                        isMan={d.isMan}
                        message={d.message}
                        key={index}
                    />
                ))
            }
            <div ref={scrollBottomRef} />
        </div>
    );
};

export default MessageArea;