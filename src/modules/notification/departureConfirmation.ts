import { Alert } from "react-native";

// Notification payloads lack authoritative membership. Never infer a private departure
// from a missing participant list or accept a sharing flag from a deep link.
export function confirmDepartureWithoutAudience(): Promise<boolean> {
    return new Promise(resolve => {
        Alert.alert(
            "지금 출발을 기록할까요?",
            "개인 일정이나 일정만 공유할 때는 나에게만 기록돼요. 출발 상태를 공유하는 일정이면 참여자에게도 알려요.",
            [
                { text: "취소", style: "cancel", onPress: () => resolve(false) },
                { text: "출발 기록", onPress: () => resolve(true) },
            ],
            { cancelable: true, onDismiss: () => resolve(false) },
        );
    });
}
