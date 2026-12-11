import SpriteKit

final class TVFlightScene: SKScene {
    private let route: TVRoute
    private let dog: TVDog
    private let practice: Bool

    private var dogNode: SKSpriteNode!
    private var scoreLabel: SKLabelNode!
    private var velocity: CGFloat = 0
    private var elapsed: TimeInterval = 0
    private var lastUpdate: TimeInterval = 0
    private var bones = 0
    private var score = 0
    private var living = true
    private var spawnTimer: TimeInterval = 0

    var onFinished: ((Bool, Int, Int) -> Void)?

    init(size: CGSize, route: TVRoute, dog: TVDog, practice: Bool) {
        self.route = route
        self.dog = dog
        self.practice = practice
        super.init(size: size)
    }

    @available(*, unavailable)
    required init?(coder aDecoder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override func didMove(to view: SKView) {
        anchorPoint = CGPoint(x: 0.5, y: 0.5)
        backgroundColor = SKColor(red: 0.06, green: 0.11, blue: 0.18, alpha: 1)
        rebuild()
    }

    func restart() {
        removeAllChildren()
        living = true
        bones = 0
        score = 0
        elapsed = 0
        lastUpdate = 0
        velocity = 0
        spawnTimer = 0
        rebuild()
    }

    func flap() {
        guard living else { return }
        velocity = 420
    }

    func pauseFlight() {
        isPaused = true
    }

    private func rebuild() {
        if let background = TVAssetStore.image(relativePath: "Level/\(route.id)/background.png") {
            let node = SKSpriteNode(texture: SKTexture(image: background))
            node.size = size
            node.zPosition = -10
            addChild(node)
        }

        let dogTexture = TVAssetStore.image(relativePath: "DogBreeds/\(dog.id)/hero0001.png")
            .map(SKTexture.init(image:))
        dogNode = SKSpriteNode(texture: dogTexture)
        dogNode.size = CGSize(width: 148, height: 120)
        dogNode.position = CGPoint(x: -size.width * 0.28, y: 0)
        dogNode.zPosition = 10
        addChild(dogNode)

        scoreLabel = SKLabelNode(fontNamed: "Helvetica-Bold")
        scoreLabel.fontSize = 36
        scoreLabel.fontColor = .white
        scoreLabel.horizontalAlignmentMode = .left
        scoreLabel.position = CGPoint(x: -size.width * 0.46, y: size.height * 0.4)
        scoreLabel.zPosition = 20
        addChild(scoreLabel)
        updateHud()

        let tip = SKLabelNode(fontNamed: "Helvetica")
        tip.text = practice ? "Practice · Select to flap · Menu to leave" : "Select to flap · Menu to leave"
        tip.fontSize = 28
        tip.fontColor = SKColor(white: 0.85, alpha: 1)
        tip.position = CGPoint(x: 0, y: -size.height * 0.42)
        tip.zPosition = 20
        tip.name = "tip"
        addChild(tip)
    }

    override func update(_ currentTime: TimeInterval) {
        guard living else { return }
        if lastUpdate == 0 {
            lastUpdate = currentTime
            return
        }
        let dt = min(1.0 / 30.0, currentTime - lastUpdate)
        lastUpdate = currentTime
        elapsed += dt
        spawnTimer += dt

        velocity -= CGFloat(980 * dt)
        dogNode.position.y += velocity * CGFloat(dt)
        dogNode.zRotation = max(-0.6, min(0.6, velocity / 900))

        let halfH = size.height * 0.45
        if dogNode.position.y > halfH || dogNode.position.y < -halfH {
            endFlight(completed: false)
            return
        }

        if spawnTimer > 1.15 {
            spawnTimer = 0
            spawnObstacle()
            spawnBone()
        }

        enumerateChildNodes(withName: "obstacle") { node, _ in
            node.position.x -= CGFloat(280 * dt)
            if node.frame.maxX < -self.size.width * 0.6 {
                node.removeFromParent()
            } else if node.frame.intersects(self.dogNode.frame.insetBy(dx: 10, dy: 10)) {
                if !self.practice {
                    self.endFlight(completed: false)
                }
            }
        }

        enumerateChildNodes(withName: "bone") { node, _ in
            node.position.x -= CGFloat(280 * dt)
            if node.frame.maxX < -self.size.width * 0.6 {
                node.removeFromParent()
            } else if node.frame.intersects(self.dogNode.frame) {
                node.removeFromParent()
                self.bones += 1
                self.score += 100
                self.updateHud()
            }
        }

        score += Int(40 * dt)
        if Int(elapsed * 10) % 3 == 0 {
            updateHud()
        }

        if elapsed >= 28 {
            endFlight(completed: true)
        }
    }

    private func spawnObstacle() {
        let building = TVAssetStore.image(relativePath: "Level/\(route.id)/building_img1.png")
            .map(SKTexture.init(image:))
        let node = SKSpriteNode(texture: building, size: CGSize(width: 90, height: 180))
        if building == nil {
            node.color = SKColor(red: 0.25, green: 0.4, blue: 0.55, alpha: 1)
            node.colorBlendFactor = 1
        }
        let top = Bool.random()
        node.position = CGPoint(
            x: size.width * 0.55,
            y: top ? size.height * 0.28 : -size.height * 0.28
        )
        node.name = "obstacle"
        node.zPosition = 5
        addChild(node)
    }

    private func spawnBone() {
        let bone = TVAssetStore.image(relativePath: "Bones/Bone_1.png")
            .map(SKTexture.init(image:))
        let node = SKSpriteNode(texture: bone, size: CGSize(width: 48, height: 48))
        node.position = CGPoint(x: size.width * 0.5, y: CGFloat.random(in: -size.height * 0.25...size.height * 0.25))
        node.name = "bone"
        node.zPosition = 6
        addChild(node)
    }

    private func updateHud() {
        scoreLabel?.text = "\(route.name)  ·  \(score)  ·  \(bones) bones"
    }

    private func endFlight(completed: Bool) {
        guard living else { return }
        living = false
        isPaused = true
        onFinished?(completed, score, bones)
    }
}
